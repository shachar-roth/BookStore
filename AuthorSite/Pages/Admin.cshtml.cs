using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace AuthorSite.Pages;

[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class AdminModel(Journal journal) : PageModel
{
    [BindProperty] public Post Input { get; set; } = new();
    [BindProperty] public string? Existing { get; set; }
    public List<Post> Posts => journal.Read();

    public IActionResult OnGet(string? edit)
    {
        if (edit is null) return Page();
        var post = Posts.Find(p => p.Slug == edit);
        if (post is null) return NotFound();
        Existing = edit;
        Input = post;
        return Page();
    }

    public IActionResult OnPostSave()
    {
        if (!ModelState.IsValid)
        {
            ModelState.AddModelError("", "בדקו שהשדות מלאים, שהכתובת תקינה ושהקישור למקור מתחיל ב־https://");
            return Page();
        }
        if (!journal.Save(Existing, Input))
        {
            ModelState.AddModelError("", "הכתובת כבר קיימת או שהרשומה השתנתה. בדקו את רשימת הרשומות.");
            return Page();
        }
        return RedirectToPage("/Admin", new { edit = Input.Slug, saved = true });
    }

    public IActionResult OnPostDelete(string slug) =>
        journal.Save(slug, null) ? RedirectToPage("/Admin") : NotFound();
}
