namespace SignalRWebSocketDemo.Services;

public class ConnectedUserService
{
    private readonly Dictionary<string, ConnectedUser> _usersByConnectionId = new();
    private readonly Dictionary<string, ConnectedUser> _usersByName = new();
    private readonly object _lock = new();

    public bool AddUser(string connectionId, string userName)
    {
        lock (_lock)
        {
            // Prevent duplicate usernames — kick the old connection
            if (_usersByName.TryGetValue(userName, out var existingUser))
            {
                _usersByConnectionId.Remove(existingUser.ConnectionId);
                _usersByName.Remove(userName);
            }

            var user = new ConnectedUser
            {
                ConnectionId = connectionId,
                UserName = userName,
                ConnectedAt = DateTime.UtcNow
            };

            _usersByConnectionId[connectionId] = user;
            _usersByName[userName] = user;
            return true;
        }
    }

    public bool RemoveUser(string connectionId)
    {
        lock (_lock)
        {
            if (_usersByConnectionId.TryGetValue(connectionId, out var user))
            {
                _usersByName.Remove(user.UserName);
                _usersByConnectionId.Remove(connectionId);
                return true;
            }
            return false;
        }
    }

    public string? GetConnectionId(string userName)
    {
        lock (_lock)
        {
            return _usersByName.TryGetValue(userName, out var user) ? user.ConnectionId : null;
        }
    }

    public string? GetUserName(string connectionId)
    {
        lock (_lock)
        {
            return _usersByConnectionId.TryGetValue(connectionId, out var user) ? user.UserName : null;
        }
    }

    public List<ConnectedUser> GetOnlineUsers()
    {
        lock (_lock)
        {
            return _usersByName.Values
                .OrderBy(u => u.UserName)
                .Select(u => new ConnectedUser
                {
                    ConnectionId = u.ConnectionId,
                    UserName = u.UserName,
                    ConnectedAt = u.ConnectedAt
                })
                .ToList();
        }
    }

    public bool IsOnline(string userName)
    {
        lock (_lock)
        {
            return _usersByName.ContainsKey(userName);
        }
    }
}

public class ConnectedUser
{
    public string ConnectionId { get; set; } = string.Empty;
    public string UserName { get; set; } = string.Empty;
    public DateTime ConnectedAt { get; set; }
}
