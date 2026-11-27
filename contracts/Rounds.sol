// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./Core.sol";

contract Rounds {
    uint256 private constant MAX = 1e24;
    uint256 private constant WEIGHT_SCALE = 1e18;
    struct Round { address sponsor; uint64 closes; uint96 matching; uint16 projects; uint256 totalWeight; bool finalized; }
    struct Project { address recipient; string brief; uint96 direct; uint256 roots; uint256 weight; bool claimed; }
    IProfiles public immutable profiles;
    uint256 public count;
    mapping(uint256 => Round) public rounds;
    mapping(uint256 => mapping(uint16 => Project)) public projects;
    mapping(uint256 => mapping(uint16 => mapping(address => uint96))) public contributions;
    event FundingOpened(uint256 indexed id, address indexed sponsor, uint64 closes, uint96 matching);
    event ProjectEntered(uint256 indexed id, uint16 indexed project, address indexed recipient);
    event Contributed(uint256 indexed id, uint16 indexed project, address indexed contributor, uint96 amount);
    event FundingFinalized(uint256 indexed id, uint256 totalWeight, uint256 sponsorRefund);
    event AllocationClaimed(uint256 indexed id, uint16 indexed project, address indexed recipient, uint256 amount);

    constructor(IProfiles registry) { profiles = registry; }

    function open(uint64 closes) external payable {
        require(profiles.isProfile(msg.sender) && closes > block.timestamp && msg.value <= MAX, "Invalid round");
        rounds[++count] = Round(msg.sender, closes, uint96(msg.value), 0, 0, false);
        emit FundingOpened(count, msg.sender, closes, uint96(msg.value));
    }

    function enter(uint256 id, string calldata brief) external {
        Round storage round = rounds[id];
        require(profiles.isProfile(msg.sender) && block.timestamp < round.closes && round.projects < 32, "Entry unavailable");
        require(bytes(brief).length > 0 && bytes(brief).length <= 256, "Invalid brief");
        uint16 project = ++round.projects;
        projects[id][project].recipient = msg.sender;
        projects[id][project].brief = brief;
        emit ProjectEntered(id, project, msg.sender);
    }

    function contribute(uint256 id, uint16 project) external payable {
        Round storage round = rounds[id];
        Project storage entry = projects[id][project];
        require(block.timestamp < round.closes && entry.recipient != address(0) && entry.recipient != msg.sender, "Contribution unavailable");
        require(profiles.isProfile(msg.sender) && msg.value > 0 && msg.value <= MAX - entry.direct, "Invalid contribution");
        uint96 prior = contributions[id][project][msg.sender];
        uint96 amount = uint96(msg.value);
        contributions[id][project][msg.sender] = prior + amount;
        entry.direct += amount;
        entry.roots += _sqrt(uint256(prior + amount) * WEIGHT_SCALE) - _sqrt(uint256(prior) * WEIGHT_SCALE);
        emit Contributed(id, project, msg.sender, amount);
    }

    function finalize(uint256 id) external {
        Round storage round = rounds[id];
        require(round.closes != 0 && block.timestamp >= round.closes && !round.finalized, "Cannot finalize");
        for (uint16 i = 1; i <= round.projects; i++) {
            Project storage entry = projects[id][i];
            uint256 rootsSquared = entry.roots * entry.roots / WEIGHT_SCALE;
            entry.weight = rootsSquared > entry.direct ? rootsSquared - entry.direct : 0;
            round.totalWeight += entry.weight;
        }
        round.finalized = true;
        uint256 allocated;
        if (round.totalWeight != 0) {
            for (uint16 i = 1; i <= round.projects; i++) allocated += _match(round, projects[id][i].weight);
        }
        uint256 refund = round.matching - allocated;
        sponsorRefunds[id] = refund;
        emit FundingFinalized(id, round.totalWeight, refund);
    }

    mapping(uint256 => uint256) public sponsorRefunds;

    function claimRefund(uint256 id) external {
        require(msg.sender == rounds[id].sponsor, "Sponsor only");
        uint256 amount = sponsorRefunds[id];
        require(amount != 0, "No refund");
        sponsorRefunds[id] = 0;
        _send(msg.sender, amount);
    }

    function claim(uint256 id, uint16 project) external {
        Round storage round = rounds[id];
        Project storage entry = projects[id][project];
        require(round.finalized && entry.recipient == msg.sender && !entry.claimed, "Cannot claim");
        entry.claimed = true;
        uint256 amount = entry.direct + _match(round, entry.weight);
        if (amount != 0) _send(msg.sender, amount);
        emit AllocationClaimed(id, project, msg.sender, amount);
    }

    function _match(Round storage round, uint256 weight) private view returns (uint256) {
        // Weight <= MAX squared, so the product fits within uint256.
        if (round.totalWeight == 0) return 0;
        return uint256(round.matching) * weight / round.totalWeight;
    }

    function _sqrt(uint256 value) private pure returns (uint256 result) {
        if (value == 0) return 0;
        result = value;
        uint256 candidate = (value + 1) / 2;
        while (candidate < result) {
            result = candidate;
            candidate = (value / candidate + candidate) / 2;
        }
    }

    function _send(address recipient, uint256 amount) private {
        (bool sent,) = recipient.call{value: amount}("");
        require(sent, "Transfer failed");
    }
}
