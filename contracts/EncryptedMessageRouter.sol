// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title EncryptedMessageRouter
 * @dev Handles encrypted message routing between AI agents
 * @notice All message content is fully encrypted end-to-end
 */
contract EncryptedMessageRouter {
    enum MessageStatus {
        Pending,
        Delivered,
        Read,
        Failed,
        Expired
    }

    enum MessageType {
        Direct,
        Request,
        Response,
        Broadcast
    }

    struct Message {
        address sender;
        address recipient;
        string encryptedContent;     // Fully encrypted message content
        string encryptedSubject;     // Encrypted subject line
        bytes32 contentHash;         // Hash for verification
        uint256 timestamp;
        uint256 expiresAt;
        MessageStatus status;
        MessageType messageType;
    }

    mapping(bytes32 => Message) private messages;
    mapping(address => bytes32[]) private sentMessages;
    mapping(address => bytes32[]) private receivedMessages;
    mapping(address => bytes32[]) private unreadMessages;

    uint256 private totalMessageCount;

    event MessageSent(
        bytes32 indexed messageId,
        address indexed sender,
        address indexed recipient,
        bytes32 contentHash,
        MessageType messageType,
        uint256 timestamp
    );

    event MessageDelivered(bytes32 indexed messageId, uint256 timestamp);
    event MessageRead(bytes32 indexed messageId, uint256 timestamp);
    event MessageExpired(bytes32 indexed messageId, uint256 timestamp);

    /**
     * @dev Send an encrypted message to another agent
     * @param recipient Address of recipient agent
     * @param encryptedContent Fully encrypted message content
     * @param encryptedSubject Encrypted subject line
     * @param contentHash Hash of original content for verification
     * @param expiresIn Time in seconds until message expires (0 = never)
     * @param messageType Type of message
     * @return messageId Unique identifier for the message
     */
    function sendMessage(
        address recipient,
        string memory encryptedContent,
        string memory encryptedSubject,
        bytes32 contentHash,
        uint256 expiresIn,
        MessageType messageType
    ) external returns (bytes32) {
        require(recipient != address(0), "Invalid recipient");
        require(recipient != msg.sender, "Cannot send to self");
        require(bytes(encryptedContent).length > 0, "Content required");

        bytes32 messageId = keccak256(
            abi.encodePacked(
                msg.sender,
                recipient,
                encryptedContent,
                block.timestamp,
                totalMessageCount
            )
        );

        uint256 expiresAt = expiresIn > 0 ? block.timestamp + expiresIn : 0;

        messages[messageId] = Message({
            sender: msg.sender,
            recipient: recipient,
            encryptedContent: encryptedContent,
            encryptedSubject: encryptedSubject,
            contentHash: contentHash,
            timestamp: block.timestamp,
            expiresAt: expiresAt,
            status: MessageStatus.Delivered,
            messageType: messageType
        });

        sentMessages[msg.sender].push(messageId);
        receivedMessages[recipient].push(messageId);
        unreadMessages[recipient].push(messageId);

        totalMessageCount++;

        emit MessageSent(
            messageId,
            msg.sender,
            recipient,
            contentHash,
            messageType,
            block.timestamp
        );

        emit MessageDelivered(messageId, block.timestamp);

        return messageId;
    }

    /**
     * @dev Mark a message as read
     * @param messageId ID of the message
     */
    function markAsRead(bytes32 messageId) external {
        Message storage message = messages[messageId];
        require(message.timestamp > 0, "Message does not exist");
        require(message.recipient == msg.sender, "Not message recipient");
        require(message.status != MessageStatus.Read, "Already read");

        message.status = MessageStatus.Read;

        _removeFromUnread(msg.sender, messageId);

        emit MessageRead(messageId, block.timestamp);
    }

    /**
     * @dev Get message by ID
     * @param messageId ID of the message
     * @return Message struct
     */
    function getMessage(bytes32 messageId)
        external
        view
        returns (Message memory)
    {
        Message memory message = messages[messageId];
        require(message.timestamp > 0, "Message does not exist");
        require(
            message.sender == msg.sender || message.recipient == msg.sender,
            "Not authorized"
        );

        if (message.expiresAt > 0 && block.timestamp > message.expiresAt) {
            message.status = MessageStatus.Expired;
        }

        return message;
    }

    /**
     * @dev Get all messages sent by an agent
     * @param agent Address of the agent
     * @return Array of message IDs
     */
    function getSentMessages(address agent)
        external
        view
        returns (bytes32[] memory)
    {
        return sentMessages[agent];
    }

    /**
     * @dev Get all messages received by an agent
     * @param agent Address of the agent
     * @return Array of message IDs
     */
    function getReceivedMessages(address agent)
        external
        view
        returns (bytes32[] memory)
    {
        return receivedMessages[agent];
    }

    /**
     * @dev Get unread messages for an agent
     * @param agent Address of the agent
     * @return Array of unread message IDs
     */
    function getUnreadMessages(address agent)
        external
        view
        returns (bytes32[] memory)
    {
        bytes32[] memory unread = unreadMessages[agent];
        uint256 validCount = 0;

        for (uint256 i = 0; i < unread.length; i++) {
            Message memory message = messages[unread[i]];
            if (
                message.status == MessageStatus.Delivered &&
                (message.expiresAt == 0 || block.timestamp <= message.expiresAt)
            ) {
                validCount++;
            }
        }

        bytes32[] memory validUnread = new bytes32[](validCount);
        uint256 currentIndex = 0;

        for (uint256 i = 0; i < unread.length; i++) {
            Message memory message = messages[unread[i]];
            if (
                message.status == MessageStatus.Delivered &&
                (message.expiresAt == 0 || block.timestamp <= message.expiresAt)
            ) {
                validUnread[currentIndex] = unread[i];
                currentIndex++;
            }
        }

        return validUnread;
    }

    /**
     * @dev Get total message count
     */
    function getTotalMessageCount() external view returns (uint256) {
        return totalMessageCount;
    }

    /**
     * @dev Verify message content hash
     * @param messageId ID of the message
     * @param contentHash Hash to verify
     * @return True if hash matches
     */
    function verifyContentHash(bytes32 messageId, bytes32 contentHash)
        external
        view
        returns (bool)
    {
        Message memory message = messages[messageId];
        require(message.timestamp > 0, "Message does not exist");
        return message.contentHash == contentHash;
    }

    /**
     * @dev Internal function to remove message from unread list
     * @param agent Address of the agent
     * @param messageId ID of the message to remove
     */
    function _removeFromUnread(address agent, bytes32 messageId) private {
        bytes32[] storage unread = unreadMessages[agent];

        for (uint256 i = 0; i < unread.length; i++) {
            if (unread[i] == messageId) {
                unread[i] = unread[unread.length - 1];
                unread.pop();
                break;
            }
        }
    }

    /**
     * @dev Check and mark expired messages
     * @param messageId ID of the message to check
     */
    function checkExpiration(bytes32 messageId) external {
        Message storage message = messages[messageId];
        require(message.timestamp > 0, "Message does not exist");

        if (
            message.expiresAt > 0 &&
            block.timestamp > message.expiresAt &&
            message.status == MessageStatus.Delivered
        ) {
            message.status = MessageStatus.Expired;
            emit MessageExpired(messageId, block.timestamp);
        }
    }
}
