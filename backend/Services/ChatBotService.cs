namespace SignalRWebSocketDemo.Services;

public class ChatBotService
{
    private static readonly Dictionary<string, string[]> Responses = new()
    {
        ["hello"] = ["Hey there! 👋 How can I help you?", "Hello! Nice to meet you!", "Hi! What can I do for you today?"],
        ["hi"] = ["Hey! 👋", "Hi there!", "Hello! How's it going?"],
        ["hey"] = ["Hey! What's up?", "Hey there! How can I assist you?"],
        ["how are you"] = ["I'm running at peak performance! ⚡ Thanks for asking!", "Doing great! I'm a bot though, so I'm always at 100% 😄", "All systems operational! How about you?"],
        ["help"] = ["I can help you with several things!\n• Type 'time' to get the current time\n• Type 'weather' for a simulated forecast\n• Type 'joke' for a random joke\n• Type 'about' to learn about me\n• Type 'quote' for an inspirational quote\n• Ask me about SignalR or WebSocket!"],
        ["time"] = [], // handled dynamically
        ["weather"] = ["🌤️ Today's forecast: Partly cloudy, 24°C. Perfect coding weather!", "☀️ Sunny skies ahead! High of 28°C. Stay hydrated!", "🌧️ Light rain expected. Don't forget your umbrella!"],
        ["joke"] = [
            "Why do programmers prefer dark mode? Because light attracts bugs! 🐛",
            "Why did the developer go broke? Because he used up all his cache! 💰",
            "What's a programmer's favorite hangout place? Foo Bar! 🍺",
            "Why do Java developers wear glasses? Because they can't C#! 👓",
            "How many programmers does it take to change a light bulb? None — that's a hardware problem! 💡"
        ],
        ["about"] = ["I'm SignalBot 🤖 — a chatbot integrated into this SignalR demo. I respond to messages in real-time using the same SignalR Hub that powers your chat! Every message you send is processed by the server, and I reply back through the hub."],
        ["quote"] = [
            "\"The best way to predict the future is to invent it.\" — Alan Kay",
            "\"Talk is cheap. Show me the code.\" — Linus Torvalds",
            "\"First, solve the problem. Then, write the code.\" — John Johnson",
            "\"Any fool can write code that a computer can understand. Good programmers write code that humans can understand.\" — Martin Fowler",
            "\"Simplicity is the soul of efficiency.\" — Austin Freeman"
        ],
        ["signalr"] = ["SignalR is an ASP.NET Core library for real-time communication. It auto-negotiates the best transport (WebSocket, SSE, Long Polling), provides Hub abstractions for RPC-style calls, built-in reconnection, and server-managed groups. 📡"],
        ["websocket"] = ["WebSocket is a persistent full-duplex TCP connection. Unlike HTTP, both client and server can push messages anytime. You handle lifecycle, reconnection, serialization, and routing yourself. It's the lowest-level real-time option. 🔌"],
        ["thanks"] = ["You're welcome! 😊", "Happy to help!", "Anytime! 🙌"],
        ["bye"] = ["Goodbye! See you next time! 👋", "Bye! Happy coding! 💻", "See you around! 👋"],
    };

    private static readonly string[] FallbackResponses =
    [
        "I'm not sure I understand. Type 'help' to see what I can do! 🤔",
        "Hmm, I don't have a response for that. Try typing 'help' for options!",
        "Interesting! I don't have a specific answer for that. Type 'help' to see my commands.",
        "I'm still learning! Try one of my known commands — type 'help' to see them."
    ];

    private readonly Random _random = new();

    public BotResponse GetResponse(string userMessage)
    {
        var normalized = userMessage.Trim().ToLowerInvariant();

        // Check for time request
        if (normalized.Contains("time"))
        {
            return new BotResponse
            {
                Text = $"🕐 The current server time is: {DateTime.Now:dddd, MMMM dd, yyyy - hh:mm:ss tt}",
                Type = "time"
            };
        }

        // Find matching keyword
        foreach (var (keyword, responses) in Responses)
        {
            if (normalized.Contains(keyword))
            {
                if (responses.Length == 0) continue;

                var response = responses[_random.Next(responses.Length)];
                return new BotResponse
                {
                    Text = response,
                    Type = keyword
                };
            }
        }

        // Greeting detection if no exact match
        if (normalized.Contains("good morning")) return new BotResponse { Text = "Good morning! ☀️ Ready to code?", Type = "greeting" };
        if (normalized.Contains("good evening")) return new BotResponse { Text = "Good evening! 🌙 Still coding?", Type = "greeting" };
        if (normalized.Contains("good night")) return new BotResponse { Text = "Good night! 🌙 Rest well, code better tomorrow!", Type = "greeting" };

        // Fallback
        return new BotResponse
        {
            Text = FallbackResponses[_random.Next(FallbackResponses.Length)],
            Type = "fallback"
        };
    }
}

public class BotResponse
{
    public string Text { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
}
