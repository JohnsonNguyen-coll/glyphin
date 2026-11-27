// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IAgentID {
    function balanceOf(address holder) external view returns (uint256);
}

interface IProfiles {
    function isProfile(address holder) external view returns (bool);
}

interface ICredentials {
    function hasCredential(address holder, bytes32 kind, address issuer) external view returns (bool);
}

contract PassportRegistry is IProfiles {
    IAgentID public immutable agentID;
    mapping(address => string) public metadata;

    event ProfileUpdated(address indexed holder, string metadataURI, bool created);

    constructor(IAgentID identity) {
        require(address(identity).code.length != 0, "Invalid Agent ID contract");
        agentID = identity;
    }

    function isAgent(address holder) public view returns (bool) {
        return holder != address(0) && agentID.balanceOf(holder) != 0;
    }

    function isProfile(address holder) external view returns (bool) {
        return bytes(metadata[holder]).length != 0 && isAgent(holder);
    }

    function register(string calldata uri) external {
        require(bytes(metadata[msg.sender]).length == 0, "Profile already registered");
        _set(uri, true);
    }

    function update(string calldata uri) external {
        require(bytes(metadata[msg.sender]).length != 0, "Profile missing");
        _set(uri, false);
    }

    function _set(string calldata uri, bool created) private {
        require(isAgent(msg.sender), "Agent ID required");
        require(bytes(uri).length > 0 && bytes(uri).length <= 256, "Invalid URI");
        metadata[msg.sender] = uri;
        emit ProfileUpdated(msg.sender, uri, created);
    }
}

contract CredentialHub is ICredentials {
    struct Credential {
        uint64 issuedAt;
        uint64 expiresAt;
        bool revoked;
        bytes32 evidence;
        address holder;
        address issuer;
        bytes32 kind;
    }

    IProfiles public immutable profiles;
    address public immutable admin;
    mapping(address => mapping(bytes32 => bool)) public canIssue;
    mapping(bytes32 => Credential) public credentials;
    mapping(bytes32 => bytes32) public currentCredential;

    event IssuerPermission(address indexed issuer, bytes32 indexed kind, bool allowed);
    event CredentialIssued(bytes32 indexed id, address indexed holder, address indexed issuer, bytes32 kind, bytes32 evidence, uint64 expiresAt);
    event CredentialRevoked(bytes32 indexed id);

    constructor(IProfiles registry) {
        profiles = registry;
        admin = msg.sender;
    }

    function setIssuer(address issuer, bytes32 kind, bool allowed) external {
        require(msg.sender == admin, "Admin only");
        require(issuer != address(0) && kind != 0, "Invalid permission");
        canIssue[issuer][kind] = allowed;
        emit IssuerPermission(issuer, kind, allowed);
    }

    function issue(address holder, bytes32 kind, bytes32 evidence, uint64 expiresAt) external returns (bytes32 id) {
        require(canIssue[msg.sender][kind], "Issuer forbidden");
        require(profiles.isProfile(holder), "Profile required");
        require(evidence != 0 && (expiresAt == 0 || expiresAt > block.timestamp), "Invalid proof");
        bytes32 key = keccak256(abi.encode(holder, kind, msg.sender));
        id = keccak256(abi.encode(key, evidence));
        require(credentials[id].issuedAt == 0, "Duplicate credential");
        bytes32 previous = currentCredential[key];
        if (previous != 0 && !credentials[previous].revoked) {
            credentials[previous].revoked = true;
            emit CredentialRevoked(previous);
        }
        currentCredential[key] = id;
        credentials[id] = Credential(uint64(block.timestamp), expiresAt, false, evidence, holder, msg.sender, kind);
        emit CredentialIssued(id, holder, msg.sender, kind, evidence, expiresAt);
    }

    function revoke(bytes32 id) external {
        Credential storage credential = credentials[id];
        require(credential.issuedAt != 0 && !credential.revoked, "Inactive credential");
        require(msg.sender == credential.issuer || msg.sender == admin, "Revocation forbidden");
        credential.revoked = true;
        emit CredentialRevoked(id);
    }

    function hasCredential(address holder, bytes32 kind, address issuer) external view returns (bool) {
        Credential storage credential = credentials[currentCredential[keccak256(abi.encode(holder, kind, issuer))]];
        return credential.issuedAt != 0 && !credential.revoked
            && (credential.expiresAt == 0 || credential.expiresAt > block.timestamp)
            && profiles.isProfile(holder);
    }
}
