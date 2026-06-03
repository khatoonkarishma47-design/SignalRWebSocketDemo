using SignalRWebSocketDemo.Hubs;
using SignalRWebSocketDemo.Middleware;
using SignalRWebSocketDemo.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton<ChatBotService>();
builder.Services.AddSingleton<ConnectedUserService>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins("http://localhost:5173", "http://localhost:5174", "http://localhost:3000")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

builder.Services.AddSignalR();
builder.Services.AddApplicationInsightsTelemetry();

var app = builder.Build();

app.UseCors("AllowFrontend");

app.UseWebSockets(new WebSocketOptions
{
    KeepAliveInterval = TimeSpan.FromSeconds(30)
});

app.UseMiddleware<WebSocketMiddleware>();

app.MapHub<ChatHub>("/hubs/chat");

app.MapGet("/", () => "SignalR & WebSocket Demo Server is running!");

app.Run();
