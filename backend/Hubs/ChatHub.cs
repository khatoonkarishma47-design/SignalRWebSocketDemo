using Microsoft.AspNetCore.SignalR;
using SignalRWebSocketDemo.Services;

namespace SignalRWebSocketDemo.Hubs;

public class ChatHub : Hub
{
    private readonly ChatBotService _botService;
    private readonly ConnectedUserService _userService;

    public ChatHub(ChatBotService botService, ConnectedUserService userService)
    {
        _botService = botService;
        _userService = userService;
    }

    // ── Registration & Online Users ──

    public async Task RegisterUser(string userName)
    {
        if (string.IsNullOrWhiteSpace(userName))
        {
            throw new HubException("Username cannot be empty");
        }

        _userService.AddUser(Context.ConnectionId, userName);

        // Send current online users to the caller
        var onlineUsers = _userService.GetOnlineUsers()
            .Where(u => u.ConnectionId != Context.ConnectionId)
            .Select(u => u.UserName)
            .ToList();
        await Clients.Caller.SendAsync("OnlineUsers", onlineUsers);

        // Notify everyone else about the new user
        await Clients.Others.SendAsync("UserJoined", userName);
        await Clients.All.SendAsync("ReceiveMessage", "System", $"{userName} joined the chat");
    }

    public List<string> GetOnlineUsers()
    {
        var currentUser = _userService.GetUserName(Context.ConnectionId);
        return _userService.GetOnlineUsers()
            .Where(u => u.UserName != currentUser)
            .Select(u => u.UserName)
            .ToList();
    }

    // ── Group Chat: broadcast to all connected clients ──

    public async Task SendMessage(string user, string message)
    {
        await Clients.All.SendAsync("ReceiveMessage", user, message);
    }

    public async Task JoinGroup(string groupName)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, groupName);
        var userName = _userService.GetUserName(Context.ConnectionId) ?? Context.ConnectionId;
        await Clients.Group(groupName).SendAsync("ReceiveMessage", "System", $"{userName} joined {groupName}");
    }

    public async Task SendMessageToGroup(string groupName, string user, string message)
    {
        await Clients.Group(groupName).SendAsync("ReceiveMessage", user, message);
    }

    public async Task SendTypingIndicator(string user)
    {
        await Clients.Others.SendAsync("UserTyping", user);
    }

    // ── Direct Message: 1-on-1 with a specific user (private) ──

    public async Task SendDirectMessage(string toUser, string message)
    {
        var fromUser = _userService.GetUserName(Context.ConnectionId);
        if (fromUser == null)
        {
            throw new HubException("You must register first");
        }

        var targetConnectionId = _userService.GetConnectionId(toUser);
        if (targetConnectionId == null)
        {
            await Clients.Caller.SendAsync("DirectMessageError", $"User '{toUser}' is not online");
            return;
        }

        // Send to the recipient
        await Clients.Client(targetConnectionId).SendAsync("DirectMessageReceived", fromUser, message);
        // Confirm back to sender
        await Clients.Caller.SendAsync("DirectMessageSent", toUser, message);
    }

    public async Task SendDirectTypingIndicator(string toUser)
    {
        var fromUser = _userService.GetUserName(Context.ConnectionId);
        if (fromUser == null) return;

        var targetConnectionId = _userService.GetConnectionId(toUser);
        if (targetConnectionId != null)
        {
            await Clients.Client(targetConnectionId).SendAsync("DirectTyping", fromUser);
        }
    }

    // ── Bot Chat: 1-on-1 with SignalBot (private, replies only to caller) ──

    public async Task SendToBot(string message)
    {
        await Clients.Caller.SendAsync("BotChatSent", message);
        await Task.Delay(300 + Random.Shared.Next(700));
        var botResponse = _botService.GetResponse(message);
        await Clients.Caller.SendAsync("BotChatReceived", botResponse.Text, botResponse.Type);
    }

    // ── Lifecycle ──

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var userName = _userService.GetUserName(Context.ConnectionId);
        _userService.RemoveUser(Context.ConnectionId);

        if (userName != null)
        {
            await Clients.Others.SendAsync("UserLeft", userName);
            await Clients.All.SendAsync("ReceiveMessage", "System", $"{userName} left the chat");
        }

        await base.OnDisconnectedAsync(exception);
    }
}
