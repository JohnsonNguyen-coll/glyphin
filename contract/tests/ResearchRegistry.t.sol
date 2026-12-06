// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IAgentID} from "../src/Core.sol";
import {ResearchRegistry} from "../src/ResearchRegistry.sol";

interface ResearchTestVm {
    function prank(address sender) external;
    function warp(uint256 timestamp) external;
    function expectRevert(bytes calldata reason) external;
}

contract TestAgentIdentity is IAgentID {
    mapping(address => uint256) public override balanceOf;

    constructor(address owner, address buyer) {
        balanceOf[owner] = 1;
        balanceOf[buyer] = 1;
    }
}

contract ResearchRegistryTest {
    ResearchTestVm private constant VM = ResearchTestVm(address(uint160(uint256(keccak256("hevm cheat code")))));
    address private constant OWNER = address(0x10);
    address private constant BUYER = address(0x20);
    address private constant REVIEWER = address(0x30);
    address private constant ATTESTOR = address(0x40);
    address private constant DELEGATE = address(0x50);
    bytes32 private constant EVIDENCE = keccak256("source evidence");
    ResearchRegistry private registry;

    function setUp() public {
        registry = new ResearchRegistry(new TestAgentIdentity(OWNER, BUYER), ATTESTOR, REVIEWER);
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

    function testReportEntitlementAndExpiringDelegation() public {
        uint256 task = createTask(true);
        VM.prank(OWNER);
        registry.anchorEvidence(task, 0, EVIDENCE);
        VM.expectRevert(bytes("Invalid version or digest"));
        VM.prank(OWNER);
        registry.anchorEvidence(task, 0, EVIDENCE);
        VM.prank(OWNER);
        bytes32 report = registry.publishReport(task, 1);

        bytes32 payment = keccak256("verified transfer");
        VM.expectRevert(bytes("Attestor required"));
        VM.prank(BUYER);
        registry.grantPaidAccess(report, BUYER, payment);
        VM.prank(ATTESTOR);
        registry.grantPaidAccess(report, BUYER, payment);
        VM.expectRevert(bytes("Payment already used or missing"));
        VM.prank(ATTESTOR);
        registry.grantPaidAccess(report, BUYER, payment);

        uint64 expires = uint64(block.timestamp + 10 minutes);
        VM.prank(BUYER);
        registry.setReadDelegation(report, DELEGATE, expires);
        require(registry.canReadReport(report, BUYER, DELEGATE), "Delegate cannot read");
        VM.warp(expires);
        require(!registry.canReadReport(report, BUYER, DELEGATE), "Expired delegation still active");
    }

    function testReviewerNeedsEvidenceAnchoredAfterDeadlineAndCannotReviseVerdict() public {
        uint256 task = createTask(true);
        uint64 deadline = uint64(block.timestamp + 1 days);
        VM.prank(OWNER);
        registry.registerHypothesis(task, "The proposal will execute.", deadline);
        VM.prank(OWNER);
        registry.anchorEvidence(task, 0, EVIDENCE);
        VM.expectRevert(bytes("Reviewer required"));
        VM.prank(OWNER);
        registry.resolveHypothesis(task, ResearchRegistry.Outcome.Confirmed, 1);
        VM.expectRevert(bytes("Review deadline not reached"));
        VM.prank(REVIEWER);
        registry.resolveHypothesis(task, ResearchRegistry.Outcome.Confirmed, 1);

        VM.warp(deadline);
        VM.expectRevert(bytes("Post-deadline evidence required"));
        VM.prank(REVIEWER);
        registry.resolveHypothesis(task, ResearchRegistry.Outcome.Confirmed, 1);
        VM.prank(OWNER);
        registry.anchorEvidence(task, 1, EVIDENCE);
        VM.prank(REVIEWER);
        registry.resolveHypothesis(task, ResearchRegistry.Outcome.Confirmed, 2);

        (uint64 pending, uint64 confirmed,,) = registry.trackRecords(OWNER);
        require(pending == 0 && confirmed == 1, "Track record not updated");
        require(registry.analystHypotheses(OWNER, 0) == task, "Hypothesis missing from analyst profile");
        require(registry.resolvedHypothesisCount() == 1, "Resolution count not updated");
        VM.expectRevert(bytes("Invalid review outcome"));
        VM.prank(REVIEWER);
        registry.resolveHypothesis(task, ResearchRegistry.Outcome.Refuted, 2);
    }

    function createTask(bool isPublic) private returns (uint256) {
        VM.prank(OWNER);
        return registry.createTask(keccak256("brief"), isPublic, address(0));
    }
}
