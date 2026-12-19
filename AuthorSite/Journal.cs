using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace AuthorSite;

public static class Site
{
    public const string Root = "https://shakedshira.com";
    public const string Books = "https://ein-hamelech.shakedshira.com";
    public const string FirstBook = Books + "/order";
    public const string Sample = Books + "/first-chapters";
    public const string Newsletter = "https://shakedshira.minisite.ms/5";
    public const string TikTok = "https://www.tiktok.com/@shakedshiraroth";
}

public class Post : IValidatableObject
{
    [Required, RegularExpression("^[a-z0-9]+(-[a-z0-9]+)*$"), MaxLength(80)]
    public string Slug { get; set; } = "";
    [Required, MaxLength(100)]
    public string Title { get; set; } = "";
    [Required, MaxLength(40)]
    public string Category { get; set; } = "";
    [Required, MaxLength(240)]
    public string Summary { get; set; } = "";
    [Required]
    public string Body { get; set; } = "";
    public string? Source { get; set; }
    [JsonIgnore]
    public string Path => "/blog/" + Slug;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Source != null && (!Uri.TryCreate(Source, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps))
            yield return new ValidationResult("הקישור למקור אינו תקין.", new[] { nameof(Source) });
    }
}

public class Journal(IWebHostEnvironment env)
{
    private readonly string file = System.IO.Path.Combine(env.ContentRootPath, "posts.json");
    private readonly object gate = new();
    private static readonly JsonSerializerOptions Format = new()
    {
        WriteIndented = true,
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.Create(
            System.Text.Unicode.UnicodeRanges.BasicLatin, System.Text.Unicode.UnicodeRanges.Hebrew)
    };

    public List<Post> Read()
    {
        lock (gate)
        {
            var posts = JsonSerializer.Deserialize<List<Post>>(File.ReadAllText(file))!;
            foreach (var post in posts)
                Validator.ValidateObject(post, new ValidationContext(post), true);
            return posts;
        }
    }

    public bool Save(string? existing, Post? post)
    {
        lock (gate)
        {
            var posts = Read();
            var index = posts.FindIndex(p => p.Slug == existing);
            if (existing is null && post is not null && !posts.Any(p => p.Slug == post.Slug))
                posts.Insert(0, post);
            else if (index >= 0 && post is null)
                posts.RemoveAt(index);
            else if (index >= 0 && post?.Slug == existing)
                posts[index] = post!;
            else
                return false;

            File.WriteAllText(file + ".tmp", JsonSerializer.Serialize(posts, Format));
            File.Move(file + ".tmp", file, true);
            return true;
        }
    }
}
