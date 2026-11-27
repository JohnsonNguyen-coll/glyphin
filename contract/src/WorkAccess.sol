// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./Core.sol";

contract WorkAccess {
    ICredentials public immutable hub;
    address public immutable issuer;
    bytes32 public constant COMPLETED_WORK = keccak256("COMPLETED_WORK");
    mapping(address => bool) public admitted;
    event Admitted(address indexed holder);

    constructor(ICredentials credentials, address marketIssuer) {
        hub = credentials;
        issuer = marketIssuer;
    }

    function enter() external {
        require(hub.hasCredential(msg.sender, COMPLETED_WORK, issuer), "Work credential required");
        require(!admitted[msg.sender], "Already admitted");
        admitted[msg.sender] = true;
        emit Admitted(msg.sender);
    }
}
