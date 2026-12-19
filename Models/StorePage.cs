namespace BookBoutique.Models;

public sealed record StorePage(string Page, string Path, string Description, bool IncludeInSitemap = false)
{
    public const string Origin = "https://ein-hamelech.shakedshira.com";
    public const string AuthorSite = "https://shakedshira.com";
    public const string FirstBookPrintIsbn = "978-965-596-008-2";
    public const int FirstBookPrintPages = 313;
    public string CanonicalUrl => Origin + Path;
    public string OutputPath => Path == "/" ? "index.html" : Path[1..] + ".html";

    public static IReadOnlyList<StorePage> Pages { get; } =
    [
        new("/Index", "/", "גלו את עין המלך, סדרת פנטזיה יהודית לנוער מאת שקד שירה רוט. הכירו את נוגה וחבריה, קראו שישה פרקים בחינם והזמינו את הספר הראשון, הנערה בנקבה.", true),
        new("/FirstChapters", "/first-chapters", "קראו בחינם את ששת הפרקים הראשונים של עין המלך והנערה בנקבה מאת שקד שירה רוט, ולוו את נוגה בצעדיה הראשונים באולפנה.", true),
        new("/Order", "/order", "הזמינו את עין המלך והנערה בנקבה מאת שקד שירה רוט כספר מודפס במשלוח או באיסוף עצמי מבנימינה, או בחרו בעותק דיגיטלי באתר עברית.", true),
        new("/OrderDetails", "/order-details", "מילוי פרטי קשר, כמות וכתובת למשלוח להזמנת עותק מודפס של עין המלך והנערה בנקבה."),
        new("/OrderThanks", "/order-thanks", "סיכום ההזמנה של עין המלך והנערה בנקבה, מספר ההזמנה והנחיות להשלמת התשלום."),
        new("/Bonus", "/bonus", "פרקים בלעדיים וסצנות שנערכו מחוץ לספר עין המלך והנערה בנקבה. קראו באתר סיפורים נוספים על נוגה וחבריה.", true),
        new("/Podcast", "/podcast", "עמוד הפודקסט של עין המלך, סדרת הפנטזיה לנוער מאת שקד שירה רוט."),
        new("/TheWorld", "/the-world", "הכירו את הדמויות של עין המלך באיורים ובסיפורים קצרים, וגלו עוד על עולמם של נוגה, אמונה וווקס.", true),
        new("/Lecture", "/lecture", "מידע על הרצאות ומפגשים עם שקד שירה רוט, מחברת סדרת עין המלך, יפורסם כאן בהמשך."),
        new("/UlpanaMap", "/ulpana-map", "מפת האולפנה של נוגה והמקומות המרכזיים בסדרת עין המלך תופיע כאן בקרוב."),
        new("/Privacy", "/privacy", "מידע על שמירת פרטי הקשר והמשלוח שנמסרים בעת הזמנת הספר באתר עין המלך.")
    ];

    public static StorePage Chapter(string slug, BonusContentItem item) =>
        new("/BonusChapter", $"/bonus/{slug}",
            string.IsNullOrWhiteSpace(item.Summary)
                ? $"״{item.Title}״, פרק בונוס מתוך עולם עין המלך מאת שקד שירה רוט, לקריאה בלעדית באתר הסדרה."
                : $"״{item.Title}״ מתוך עין המלך: {item.Summary.Trim()}",
            !string.IsNullOrWhiteSpace(item.PdfFileName));
}
