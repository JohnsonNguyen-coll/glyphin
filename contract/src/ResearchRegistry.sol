// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IAgentID} from "./Core.sol";

contract ResearchRegistry {
    struct Task {
        address owner;
        address publisher;
        bytes32 briefHash;
        bool isPublic;
        uint64 version;
    }

    IAgentID public immutable agentID;
    address public immutable settlementAttestor;
    uint256 public taskCount;

    mapping(uint256 => Task) public tasks;
    mapping(uint256 => mapping(address => bool)) public follows;
    mapping(uint256 => mapping(uint64 => bytes32)) public evidence;
    mapping(bytes32 => address) public sellers;
    mapping(bytes32 => mapping(address => bool)) public reportAccess;
    mapping(bytes32 => bool) public usedPayments;
    mapping(bytes32 => mapping(address => mapping(address => uint64))) public readDelegations;

    event TaskCreated(uint256 indexed taskId, address indexed owner, bytes32 briefHash, bool isPublic);
    event PublisherChanged(uint256 indexed taskId, address indexed publisher);
    event FollowChanged(uint256 indexed taskId, address indexed holder, bool active);
    event EvidenceAnchored(uint256 indexed taskId, uint64 indexed version, bytes32 digest, address publisher);
    event ReportPublished(bytes32 indexed reportId, uint256 indexed taskId, uint64 version, address indexed seller);
    event AccessGranted(bytes32 indexed reportId, address indexed buyer, bytes32 indexed paymentId);
    event ReadDelegationChanged(bytes32 indexed reportId, address indexed holder, address indexed delegate, uint64 expiresAt);

    constructor(IAgentID identity, address attestor) {
        require(address(identity).code.length != 0 && attestor != address(0), "Invalid configuration");
        agentID = identity;
        settlementAttestor = attestor;
    }

    modifier onlyHolder() {
        require(isAgent(msg.sender), "Agent ID required");
        _;
    }

    function isAgent(address holder) public view returns (bool) {
        return holder != address(0) && agentID.balanceOf(holder) != 0;
    }

    function createTask(bytes32 briefHash, bool isPublic, address publisher) external onlyHolder returns (uint256 id) {
        require(briefHash != 0, "Brief required");
        id = ++taskCount;
        tasks[id] = Task(msg.sender, publisher, briefHash, isPublic, 0);
        emit TaskCreated(id, msg.sender, briefHash, isPublic);
        emit PublisherChanged(id, publisher);
    }

    function setPublisher(uint256 id, address publisher) external onlyHolder {
        require(tasks[id].owner == msg.sender, "Task owner required");
        tasks[id].publisher = publisher;
        emit PublisherChanged(id, publisher);
    }

    function setFollow(uint256 id, bool active) external onlyHolder {
        require(tasks[id].isPublic && tasks[id].owner != msg.sender, "Public task required");
        require(follows[id][msg.sender] != active, "Already set");
        follows[id][msg.sender] = active;
        emit FollowChanged(id, msg.sender, active);
    }

    function anchorEvidence(uint256 id, uint64 previousVersion, bytes32 digest) external {
        Task storage task = tasks[id];
        require(isAgent(task.owner) && (msg.sender == task.owner || msg.sender == task.publisher), "Publisher required");
        require(digest != 0 && previousVersion == task.version, "Invalid version or digest");
        uint64 version = ++task.version;
        evidence[id][version] = digest;
        emit EvidenceAnchored(id, version, digest, msg.sender);
    }

    function publishReport(uint256 id, uint64 version) external onlyHolder returns (bytes32 reportId) {
        require(tasks[id].owner == msg.sender && evidence[id][version] != 0, "Anchored version required");
        reportId = keccak256(abi.encode(id, version));
        require(sellers[reportId] == address(0), "Already published");
        sellers[reportId] = msg.sender;
        emit ReportPublished(reportId, id, version, msg.sender);
    }

    // The attestor verifies settled x402 payments off-chain before recording access.
    function grantPaidAccess(bytes32 reportId, address buyer, bytes32 paymentId) external {
        require(msg.sender == settlementAttestor, "Attestor required");
        require(sellers[reportId] != address(0) && isAgent(buyer), "Report and Agent ID required");
        require(paymentId != 0 && !usedPayments[paymentId], "Payment already used or missing");
        usedPayments[paymentId] = true;
        reportAccess[reportId][buyer] = true;
        emit AccessGranted(reportId, buyer, paymentId);
    }

    function setReadDelegation(bytes32 reportId, address delegate, uint64 expiresAt) external {
        require(delegate != address(0) && delegate != msg.sender, "Invalid delegate");
        if (expiresAt != 0) {
            require(_canRead(reportId, msg.sender) && expiresAt > block.timestamp, "Invalid access or expiry");
        }
        readDelegations[reportId][msg.sender][delegate] = expiresAt;
        emit ReadDelegationChanged(reportId, msg.sender, delegate, expiresAt);
    }

    function canReadReport(bytes32 reportId, address holder, address reader) external view returns (bool) {
        return _canRead(reportId, holder) && (holder == reader || readDelegations[reportId][holder][reader] > block.timestamp);
    }

    function _canRead(bytes32 reportId, address holder) private view returns (bool) {
        return (sellers[reportId] == holder || reportAccess[reportId][holder]) && isAgent(holder);
    }
}
