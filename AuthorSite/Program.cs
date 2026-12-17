using System.Net;
using System.Xml.Linq;
using AuthorSite;

var exporting = args is ["export-static"];
var builder = WebApplication.CreateBuilder(args);
builder.Services.AddRazorPages();
builder.Services.AddSingleton<Journal>();
var app = builder.Build();

app.UseStaticFiles();
app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/admin") &&
        (exporting || context.Connection.RemoteIpAddress is not { } ip || !IPAddress.IsLoopback(ip)
         || context.Request.Host.Host is not ("localhost" or "127.0.0.1" or "[::1]")))
    {
        context.Response.StatusCode = 404;
        return;
    }
    await next();
});
app.MapRazorPages();

if (!exporting)
{
    await app.RunAsync();
    return;
}

app.Urls.Clear();
app.Urls.Add("http://127.0.0.1:0");
await app.StartAsync();
try
{
    using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };
    var posts = app.Services.GetRequiredService<Journal>().Read();
    var routes = new[] { "/", "/about", "/publishing", "/blog" }.Concat(posts.Select(p => p.Path));
    var output = Path.Combine(app.Environment.ContentRootPath, "dist");
    if (Directory.Exists(output)) Directory.Delete(output, true);
    Directory.CreateDirectory(Path.Combine(output, "blog"));
    XNamespace ns = "http://www.sitemaps.org/schemas/sitemap/0.9";
    var sitemap = new XElement(ns + "urlset");
    foreach (var route in routes)
    {
        var html = await client.GetStringAsync(route);
        var filename = route == "/" ? "index.html" : route[1..] + ".html";
        await File.WriteAllTextAsync(Path.Combine(output, filename), html);
        sitemap.Add(new XElement(ns + "url", new XElement(ns + "loc", Site.Root + route)));
    }
    await File.WriteAllTextAsync(Path.Combine(output, "sitemap.xml"), sitemap.ToString());
    await File.WriteAllTextAsync(Path.Combine(output, "robots.txt"), $"Sitemap: {Site.Root}/sitemap.xml\n");
    foreach (var file in Directory.EnumerateFiles(app.Environment.WebRootPath, "*", SearchOption.AllDirectories))
    {
        var target = Path.Combine(output, Path.GetRelativePath(app.Environment.WebRootPath, file));
        Directory.CreateDirectory(Path.GetDirectoryName(target)!);
        File.Copy(file, target);
    }
}
finally
{
    await app.StopAsync();
}
