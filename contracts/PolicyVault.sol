// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract PolicyVault {
    struct Policy { uint96 remaining; uint64 expires; }
    mapping(address => mapping(address => Policy)) public policies;
    event PolicyUpdated(address indexed holder, address indexed recipient, uint96 limit, uint64 expires);
    event PolicyTransfer(address indexed holder, address indexed recipient, uint256 amount);

    function setPolicy(address recipient, uint96 limit, uint64 expires) external {
        require(recipient != address(0) && (limit == 0 || expires > block.timestamp), "Invalid policy");
        policies[msg.sender][recipient] = Policy(limit, expires);
        emit PolicyUpdated(msg.sender, recipient, limit, expires);
    }

    function transferTo(address payable recipient) external payable {
        Policy storage policy = policies[msg.sender][recipient];
        require(block.timestamp < policy.expires && msg.value > 0 && msg.value <= policy.remaining, "Policy denied");
        policy.remaining -= uint96(msg.value);
        (bool sent,) = recipient.call{value: msg.value}("");
        require(sent, "Transfer failed");
        emit PolicyTransfer(msg.sender, recipient, msg.value);
    }
}
