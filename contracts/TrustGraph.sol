// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./Core.sol";

contract TrustGraph {
    uint256 public constant STAKE = 0.001 ether;
    uint256 public constant LIFETIME = 30 days;
    uint256 public constant REVIEW = 7 days;
    struct Vouch { uint64 created; uint64 reportUntil; bytes32 proof; bytes32 report; bool slashPending; }
    IProfiles public immutable profiles;
    address public immutable adjudicator = msg.sender;
    mapping(address => mapping(address => Vouch)) public vouches;
    mapping(address => address[]) private incoming;
    mapping(address => uint256) public credit;
    event Vouched(address indexed endorser, address indexed holder, uint256 stake, uint64 expires, bytes32 proof);
    event FraudReported(address indexed endorser, address indexed holder, bytes32 proof, uint64 reviewUntil);
    event FraudDecided(address indexed endorser, address indexed holder, bool slash, bytes32 decision);
    event VouchClosed(address indexed endorser, address indexed holder, bool slashed);
    event StakeWithdrawn(address indexed recipient, uint256 amount);

    constructor(IProfiles registry) { profiles = registry; }

    function vouch(address holder, bytes32 proof) external payable {
        require(msg.value == STAKE && proof != 0 && holder != msg.sender, "Invalid vouch");
        require(profiles.isProfile(msg.sender) && profiles.isProfile(holder), "Profiles required");
        require(vouches[msg.sender][holder].created == 0 && vouches[holder][msg.sender].created == 0, "Existing or reciprocal vouch");
        require(incoming[holder].length < 32, "Vouch limit");
        address[] storage endorsements = incoming[msg.sender];
        for (uint256 i; i < endorsements.length; i++) {
            require(vouches[holder][endorsements[i]].created == 0, "Triangle vouch");
        }
        vouches[msg.sender][holder] = Vouch(uint64(block.timestamp), 0, proof, 0, false);
        incoming[holder].push(msg.sender);
        emit Vouched(msg.sender, holder, msg.value, uint64(block.timestamp + LIFETIME), proof);
    }

    function trustScore(address holder) external view returns (uint256 score) {
        if (!profiles.isProfile(holder)) return 0;
        for (uint256 i; i < incoming[holder].length; i++) {
            address endorser = incoming[holder][i];
            Vouch storage item = vouches[endorser][holder];
            uint256 expires = uint256(item.created) + LIFETIME;
            if (expires > block.timestamp && item.reportUntil <= block.timestamp && !item.slashPending && profiles.isProfile(endorser)) {
                score += (expires - block.timestamp) * 100 / LIFETIME;
            }
        }
    }

    function endorsers(address holder) external view returns (address[] memory) {
        return incoming[holder];
    }

    function report(address endorser, bytes32 proof) external {
        Vouch storage item = vouches[endorser][msg.sender];
        require(item.created != 0 && block.timestamp < uint256(item.created) + LIFETIME && item.report == 0 && proof != 0, "Cannot report");
        item.report = proof;
        item.reportUntil = uint64(block.timestamp + REVIEW);
        emit FraudReported(endorser, msg.sender, proof, item.reportUntil);
    }

    function decide(address endorser, address holder, bool slash, bytes32 decision) external {
        require(msg.sender == adjudicator && decision != 0, "Adjudicator only");
        Vouch storage item = vouches[endorser][holder];
        require(item.report != 0 && block.timestamp < item.reportUntil, "Case unavailable");
        item.slashPending = slash;
        item.reportUntil = uint64(block.timestamp);
        emit FraudDecided(endorser, holder, slash, decision);
    }

    function enforceSlash(address endorser, address holder) external {
        require(vouches[endorser][holder].slashPending, "No slash verdict");
        _close(endorser, holder, true);
    }

    function release(address endorser, address holder) external {
        Vouch storage item = vouches[endorser][holder];
        require(item.created != 0 && block.timestamp >= uint256(item.created) + LIFETIME && block.timestamp >= item.reportUntil && !item.slashPending, "Stake locked");
        _close(endorser, holder, false);
    }

    function _close(address endorser, address holder, bool slashed) private {
        delete vouches[endorser][holder];
        address[] storage active = incoming[holder];
        for (uint256 i; i < active.length; i++) {
            if (active[i] != endorser) continue;
            active[i] = active[active.length - 1];
            active.pop();
            break;
        }
        credit[slashed ? holder : endorser] += STAKE;
        emit VouchClosed(endorser, holder, slashed);
    }

    function withdraw() external {
        uint256 amount = credit[msg.sender];
        require(amount != 0, "Nothing to withdraw");
        credit[msg.sender] = 0;
        (bool sent,) = msg.sender.call{value: amount}("");
        require(sent, "Withdrawal failed");
        emit StakeWithdrawn(msg.sender, amount);
    }
}
