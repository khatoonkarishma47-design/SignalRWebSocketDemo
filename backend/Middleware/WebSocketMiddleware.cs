using System.Net.WebSockets;

namespace SignalRWebSocketDemo.Middleware;

public class WebSocketMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<WebSocketMiddleware> _logger;

    public WebSocketMiddleware(RequestDelegate next, ILogger<WebSocketMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        if (context.Request.Path == "/ws" && context.WebSockets.IsWebSocketRequest)
        {
            var webSocket = await context.WebSockets.AcceptWebSocketAsync();
            var connectionId = Guid.NewGuid().ToString("N")[..8];

            _logger.LogInformation("WebSocket connected: {ConnectionId}", connectionId);

            await HandleWebSocketAsync(webSocket, connectionId);
        }
        else
        {
            await _next(context);
        }
    }

    private async Task HandleWebSocketAsync(WebSocket webSocket, string connectionId)
    {
        var buffer = new byte[1024 * 4];

        try
        {
            // Send welcome message
            var welcomeMsg = System.Text.Json.JsonSerializer.Serialize(new
            {
                type = "welcome",
                connectionId,
                message = "Connected to raw WebSocket endpoint!",
                timestamp = DateTime.UtcNow
            });
            var welcomeBytes = System.Text.Encoding.UTF8.GetBytes(welcomeMsg);
            await webSocket.SendAsync(new ArraySegment<byte>(welcomeBytes), WebSocketMessageType.Text, true, CancellationToken.None);

            while (webSocket.State == WebSocketState.Open)
            {
                var result = await webSocket.ReceiveAsync(new ArraySegment<byte>(buffer), CancellationToken.None);

                if (result.MessageType == WebSocketMessageType.Close)
                {
                    _logger.LogInformation("WebSocket closing: {ConnectionId}", connectionId);
                    await webSocket.CloseAsync(WebSocketCloseStatus.NormalClosure, "Closing", CancellationToken.None);
                    break;
                }

                if (result.MessageType == WebSocketMessageType.Text)
                {
                    var message = System.Text.Encoding.UTF8.GetString(buffer, 0, result.Count);
                    _logger.LogInformation("WebSocket received from {ConnectionId}: {Message}", connectionId, message);

                    // Echo back with metadata
                    var echoMsg = System.Text.Json.JsonSerializer.Serialize(new
                    {
                        type = "echo",
                        connectionId,
                        originalMessage = message,
                        timestamp = DateTime.UtcNow,
                        serverNote = "This is a raw WebSocket echo response"
                    });
                    var echoBytes = System.Text.Encoding.UTF8.GetBytes(echoMsg);
                    await webSocket.SendAsync(new ArraySegment<byte>(echoBytes), WebSocketMessageType.Text, true, CancellationToken.None);
                }
            }
        }
        catch (WebSocketException ex)
        {
            _logger.LogError(ex, "WebSocket error for {ConnectionId}", connectionId);
        }
        finally
        {
            if (webSocket.State != WebSocketState.Closed)
            {
                webSocket.Dispose();
            }
        }
    }
}
