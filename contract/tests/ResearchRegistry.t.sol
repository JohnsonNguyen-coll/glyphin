// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ArcResearchIdentity} from "../src/ArcResearchIdentity.sol";
import {ResearchRegistry} from "../src/ResearchRegistry.sol";

interface ResearchTestVm {
    function prank(address sender) external;
    function warp(uint256 timestamp) external;
    function expectRevert(bytes calldata reason) external;
}

contract ResearchRegistryTest {
    ResearchTestVm private constant VM = ResearchTestVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address private constant OWNER = address(0x10);
    address private constant BUYER = address(0x20);
    address private constant DELEGATE = address(0x50);
    bytes32 private constant EVIDENCE = keccak256("source evidence");
    ResearchRegistry private registry;

    function setUp() public {
        ArcResearchIdentity identity = new ArcResearchIdentity();
        registry = new ResearchRegistry(identity);
        VM.prank(OWNER);
        identity.activate();
        VM.prank(BUYER);
        identity.activate();
    }

    function testArcIdentityActivationIsScopedToTheCaller() public {
        ArcResearchIdentity identity = ArcResearchIdentity(address(registry.agentID()));
        require(!registry.isAgent(DELEGATE), "Unactivated wallet authorized");
        VM.prank(DELEGATE);
        identity.activate();
        require(registry.isAgent(DELEGATE), "Activated wallet denied");
        require(identity.balanceOf(DELEGATE) == 1, "Unexpected identity balance");
        VM.expectRevert(abi.encodeWithSelector(ArcResearchIdentity.AlreadyActive.selector));
        VM.prank(DELEGATE);
        identity.activate();
    }

    function testTaskRequiresAgentIdAndOnlyPublicTasksCanBeFollowed() public {
        VM.expectRevert(bytes("Agent ID required"));
        VM.prank(DELEGATE);
        registry.createTask(keccak256("brief"), true, address(0));

        uint256 privateTask = createTask(false);
        VM.expectRevert(bytes("Public task required"));
        VM.prank(BUYER);
        registry.setFollow(privateTask, true);

        uint256 publicTask = createTask(true);
        VM.prank(BUYER);
        registry.setFollow(publicTask, true);
        require(registry.follows(publicTask, BUYER), "Follow not stored");
    }

    function testPublishedReportAllowsExpiringReadDelegationForAgentIdHolder() public {
        uint256 task = createTask(true);
        VM.expectRevert(bytes("Anchored version required"));
        VM.prank(OWNER);
        registry.publishReport(task, 1);

        VM.prank(OWNER);
        registry.anchorEvidence(task, 0, EVIDENCE);
        VM.expectRevert(bytes("Anchored version required"));
        VM.prank(BUYER);
        registry.publishReport(task, 1);
        VM.expectRevert(bytes("Invalid version or digest"));
        VM.prank(OWNER);
        registry.anchorEvidence(task, 0, EVIDENCE);
        VM.prank(OWNER);
        bytes32 report = registry.publishReport(task, 1);

        uint64 expires = uint64(block.timestamp + 10 minutes);
        VM.expectRevert(bytes("Invalid report, holder or expiry"));
        VM.prank(DELEGATE);
        registry.setReadDelegation(report, BUYER, expires);
        VM.prank(BUYER);
        registry.setReadDelegation(report, DELEGATE, expires);
        require(registry.hasReadDelegation(report, BUYER, DELEGATE), "Delegation missing");
        VM.prank(BUYER);
        registry.setReadDelegation(report, DELEGATE, 0);
        require(!registry.hasReadDelegation(report, BUYER, DELEGATE), "Revoked delegation still active");
        VM.prank(BUYER);
        registry.setReadDelegation(report, DELEGATE, expires);
        VM.warp(expires);
        require(!registry.hasReadDelegation(report, BUYER, DELEGATE), "Expired delegation still active");
    }

    function createTask(bool isPublic) private returns (uint256) {
        VM.prank(OWNER);
        return registry.createTask(keccak256("brief"), isPublic, address(0));
    }
}
