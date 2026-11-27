// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import "./League.sol";

interface ICourt {
    function open(uint256 order, address buyer, address seller, bytes32 proof) external;
}

contract Market {
    bytes32 public constant COMPLETED_WORK = keccak256("COMPLETED_WORK");
    enum State { None, Open, Delivered, Disputed, Paid, Refunded, Split }
    struct Listing { address buyer; string brief; uint96 price; bool gated; bool active; }
    struct Offer { address seller; string brief; uint96 price; bool perCall; bool active; }
    struct Order { address buyer; address seller; uint96 amount; uint64 deadline; State state; bytes32 proof; }

    CredentialHub public immutable hub;
    League public immutable league;
    address public immutable admin = msg.sender;
    ICourt public court;
    uint256 public listingCount;
    uint256 public offerCount;
    mapping(uint256 => Listing) public listings;
    mapping(uint256 => Offer) public offers;
    mapping(uint256 => Order) public orders;
    mapping(address => uint256) public withdrawable;
    event ListingChanged(uint256 indexed id, address indexed buyer, bool active);
    event OfferChanged(uint256 indexed id, address indexed seller, bool active);
    event OfferPurchased(uint256 indexed offer, uint256 indexed order, address indexed buyer);
    event OrderChanged(uint256 indexed id, address indexed buyer, address indexed seller, State state, bytes32 proof);
    event Withdrawn(address indexed recipient, uint256 amount);

    constructor(CredentialHub credentials, League forecastLeague) { hub = credentials; league = forecastLeague; }

    function setCourt(ICourt disputeCourt) external {
        require(msg.sender == admin && address(court) == address(0) && address(disputeCourt).code.length > 0, "Cannot set court");
        court = disputeCourt;
    }

    function list(string calldata brief, bool gated) external payable {
        require(msg.value != 0 && msg.value <= type(uint96).max && bytes(brief).length > 0 && bytes(brief).length <= 256, "Invalid listing");
        require(hub.profiles().isProfile(msg.sender), "Profile required");
        listings[++listingCount] = Listing(msg.sender, brief, uint96(msg.value), gated, true);
        emit ListingChanged(listingCount, msg.sender, true);
    }

    function cancel(uint256 id) external {
        Listing storage listing = listings[id];
        require(listing.active && msg.sender == listing.buyer, "Cannot cancel");
        listing.active = false;
        withdrawable[msg.sender] += listing.price;
        emit ListingChanged(id, msg.sender, false);
    }

    function offer(string calldata brief, uint96 price, bool perCall) external {
        require(hub.profiles().isProfile(msg.sender), "Profile required");
        require(bytes(brief).length > 0 && bytes(brief).length <= 256 && price > 0, "Invalid offer");
        offers[++offerCount] = Offer(msg.sender, brief, price, perCall, true);
        emit OfferChanged(offerCount, msg.sender, true);
    }

    function closeOffer(uint256 id) external {
        Offer storage available = offers[id];
        require(available.active && available.seller == msg.sender, "Cannot close offer");
        available.active = false;
        emit OfferChanged(id, msg.sender, false);
    }

    function purchase(uint256 id, bytes32 requestHash) external payable {
        Offer storage available = offers[id];
        require(available.active && available.seller != msg.sender && msg.value == available.price && requestHash != 0, "Invalid purchase");
        require(hub.profiles().isProfile(msg.sender) && hub.profiles().isProfile(available.seller), "Profiles required");
        uint256 order = ++listingCount;
        listings[order] = Listing(msg.sender, available.brief, available.price, false, false);
        orders[order] = Order(msg.sender, available.seller, available.price, uint64(block.timestamp + 7 days), State.Open, 0);
        emit OfferPurchased(id, order, msg.sender);
        emit ServiceRequested(order, requestHash);
        _emit(order);
    }

    event ServiceRequested(uint256 indexed order, bytes32 requestHash);

    function eligible(uint256 id, address seller) public view returns (bool) {
        Listing storage listing = listings[id];
        return listing.active && seller != listing.buyer && hub.profiles().isProfile(seller)
            && (!listing.gated || hub.hasCredential(seller, league.TOP_FORECASTER(), address(league)));
    }

    function accept(uint256 id) external {
        require(eligible(id, msg.sender), "Seller ineligible");
        Listing storage listing = listings[id];
        listing.active = false;
        orders[id] = Order(listing.buyer, msg.sender, listing.price, uint64(block.timestamp + 7 days), State.Open, 0);
        emit ListingChanged(id, listing.buyer, false);
        _emit(id);
    }

    function deliver(uint256 id, bytes32 proof) external {
        Order storage order = orders[id];
        require(order.state == State.Open && msg.sender == order.seller && block.timestamp < order.deadline && proof != 0, "Cannot deliver");
        order.proof = proof;
        order.deadline = uint64(block.timestamp + 3 days);
        order.state = State.Delivered;
        _emit(id);
    }

    function approve(uint256 id) external {
        Order storage order = orders[id];
        require(order.state == State.Delivered && (msg.sender == order.buyer || block.timestamp >= order.deadline), "Cannot approve");
        _settle(id, 10_000);
    }

    function refund(uint256 id) external {
        Order storage order = orders[id];
        require(order.state == State.Open && block.timestamp >= order.deadline, "Cannot refund");
        _settle(id, 0);
    }

    function dispute(uint256 id, bytes32 proof) external {
        Order storage order = orders[id];
        require(order.state == State.Delivered && msg.sender == order.buyer && block.timestamp < order.deadline && proof != 0, "Cannot dispute");
        order.state = State.Disputed;
        court.open(id, order.buyer, order.seller, proof);
        _emit(id);
    }

    function resolveDispute(uint256 id, uint16 sellerBps) external {
        require(msg.sender == address(court) && orders[id].state == State.Disputed, "Court only");
        require(sellerBps <= 10_000, "Invalid allocation");
        _settle(id, sellerBps);
    }

    function claimWork(uint256 id) external {
        Order storage order = orders[id];
        require(order.state == State.Paid && msg.sender == order.seller, "Work not paid");
        hub.issue(msg.sender, COMPLETED_WORK, bytes32(id), 0);
    }

    function _settle(uint256 id, uint16 sellerBps) private {
        Order storage order = orders[id];
        uint256 sellerAmount = uint256(order.amount) * sellerBps / 10_000;
        order.state = sellerBps == 10_000 ? State.Paid : sellerBps == 0 ? State.Refunded : State.Split;
        withdrawable[order.seller] += sellerAmount;
        withdrawable[order.buyer] += order.amount - sellerAmount;
        _emit(id);
    }

    function withdraw() external {
        uint256 amount = withdrawable[msg.sender];
        require(amount != 0, "Nothing to withdraw");
        withdrawable[msg.sender] = 0;
        (bool sent,) = msg.sender.call{value: amount}("");
        require(sent, "Withdrawal failed");
        emit Withdrawn(msg.sender, amount);
    }

    function _emit(uint256 id) private {
        Order storage order = orders[id];
        emit OrderChanged(id, order.buyer, order.seller, order.state, order.proof);
    }
}
