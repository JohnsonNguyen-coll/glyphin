// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IAgentID} from "./Core.sol";

/// @notice Self-activated Glyphin research access on Arc, scoped to a wallet.
contract ArcResearchIdentity is IAgentID {
    mapping(address => uint256) public override balanceOf;
    event IdentityActivated(address indexed holder);

    error AlreadyActive();

    function activate() external {
        if (balanceOf[msg.sender] != 0) revert AlreadyActive();
        balanceOf[msg.sender] = 1;
        emit IdentityActivated(msg.sender);
    }
}
