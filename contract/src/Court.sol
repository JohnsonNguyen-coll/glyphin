// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./Market.sol";

contract Court is ICourt {
    struct Case {
        address buyer;
        address seller;
        uint64 closes;
        uint8 buyerVotes;
        uint8 sellerVotes;
        bool finalized;
        uint16 sellerBps;
        bytes32 proof;
    }
    Market public immutable market;
    address public immutable admin = msg.sender;
    address[3] public panel;
    mapping(uint256 => Case) public cases;
    mapping(uint256 => mapping(address => bool)) public selected;
    mapping(uint256 => mapping(address => bool)) public voted;
    event CaseOpened(uint256 indexed id, bytes32 proof, uint64 closes);
    event Evidence(uint256 indexed id, address indexed party, bytes32 proof);
    event JurySelected(uint256 indexed id, address indexed juror);
    event PanelUpdated(address[3] jurors);
    event Vote(uint256 indexed id, address indexed juror, bool forSeller);
    event Verdict(uint256 indexed id, uint16 sellerBps);

    constructor(Market orderMarket) { market = orderMarket; }

    function setPanel(address[3] calldata jurors) external {
        require(msg.sender == admin, "Admin only");
        for (uint256 i; i < 3; i++) {
            require(market.hub().profiles().isProfile(jurors[i]), "Juror profile required");
            for (uint256 j; j < i; j++) require(jurors[i] != jurors[j], "Duplicate juror");
        }
        panel = jurors;
        emit PanelUpdated(jurors);
    }

    function open(uint256 id, address buyer, address seller, bytes32 proof) external {
        require(msg.sender == address(market) && cases[id].closes == 0, "Market only");
        uint64 closes = uint64(block.timestamp + 3 days);
        cases[id] = Case(buyer, seller, closes, 0, 0, false, 0, proof);
        emit CaseOpened(id, proof, closes);
        for (uint256 i; i < 3; i++) {
            address juror = panel[i];
            if (juror != address(0) && juror != buyer && juror != seller && market.hub().profiles().isProfile(juror)) {
                selected[id][juror] = true;
                emit JurySelected(id, juror);
            }
        }
    }

    function evidence(uint256 id, bytes32 proof) external {
        Case storage dispute = cases[id];
        require(block.timestamp < dispute.closes && (msg.sender == dispute.buyer || msg.sender == dispute.seller) && proof != 0, "Evidence unavailable");
        emit Evidence(id, msg.sender, proof);
    }

    function vote(uint256 id, bool forSeller) external {
        Case storage dispute = cases[id];
        require(block.timestamp < dispute.closes && selected[id][msg.sender] && !voted[id][msg.sender], "Cannot vote");
        require(market.hub().profiles().isProfile(msg.sender), "Juror profile required");
        voted[id][msg.sender] = true;
        if (forSeller) dispute.sellerVotes++;
        else dispute.buyerVotes++;
        emit Vote(id, msg.sender, forSeller);
    }

    function finalize(uint256 id) external {
        Case storage dispute = cases[id];
        require(dispute.closes != 0 && !dispute.finalized && block.timestamp >= dispute.closes, "Cannot finalize");
        uint16 split = 5000;
        if (dispute.sellerVotes >= 2) split = 10_000;
        if (dispute.buyerVotes >= 2) split = 0;
        dispute.finalized = true;
        dispute.sellerBps = split;
        market.resolveDispute(id, split);
        emit Verdict(id, split);
    }
}
