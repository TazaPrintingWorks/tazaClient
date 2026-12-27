/**
 * Contextual UI dictionary for English (en), Amharic (am), and Afaan Oromoo (om).
 * Strings reflect Taza Printing & Advertising workshop operations naturally,
 * rather than word-for-word dictionary translations.
 */
const DICT = {
  // Brand & Shell
  "Taza Printing Works": { am: "ታዛ የህትመት ሥራዎች", om: "Hojii Maxxansa Taza" },
  "Operation Panel": { am: "የሥራ መቆጣጠሪያ", om: "Gabatee Hojii" },
  "Loading...": { am: "በመጫን ላይ...", om: "Fe'aa jira..." },
  "Loading": { am: "በመጫን ላይ", om: "Fe'aa jira" },
  "Logout": { am: "ውጣ", om: "Bahi" },
  "Home": { am: "መነሻ", om: "Mana" },

  // Sidebar Groups
  "WORKSPACE": { am: "የሥራ ቦታ", om: "Iddoo Hojii" },
  "PRODUCTIONS": { am: "የምርት ሂደት", om: "Oomisha" },
  "JOB ORDER TRACK": { am: "የትዕዛዝ ክትትል", om: "Hordoffii Ajaja Hojii" },
  "FINANCE": { am: "ፋይናንስ", om: "Faayinaansii" },
  "ORDERS & CLIENT": { am: "ትዕዛዞች እና ደንበኞች", om: "Ajajaafi Maamiltoota" },
  "INVENTORY MGMT": { am: "የንብረት እና ማሽን አስተዳደር", om: "Bulchiinsa Qabeenyaa" },
  "ACCESS CONTROL": { am: "የመዳረሻ ቁጥጥር", om: "To'annoo Hayyamaa" },

  // Sidebar Links
  "Dashboard": { am: "ዋና መቆጣጠሪያ", om: "Daashboordii" },
  "Workflow Pipeline": { am: "የሥራ ሂደት መስመር", om: "Adeemsa Hojii" },
  "Work Centre": { am: "የሥራ ማዕከል", om: "Wiirtuu Hojii" },
  "New Production Queue": { am: "አዲስ የምርት ወረፋ", om: "Tartiiba Oomishaa Haaraa" },
  "In Production": { am: "በምርት ላይ ያሉ", om: "Oomisha Irra Kan Jiran" },
  "Completed": { am: "የተጠናቀቁ", om: "Xumuraman" },
  "Completed Productions": { am: "የተጠናቀቁ ምርቶች", om: "Oomishaalee Xumuraman" },
  "Completed Jobs": { am: "የተጠናቀቁ ሥራዎች", om: "Hojiiwwan Xumuraman" },
  "Report Defects": { am: "ብልሽት / ጉድለት ሪፖርት", om: "Gabaasa Hanqinaa" },
  "Audit log": { am: "የእንቅስቃሴ መዝገብ", om: "Galmee Hordoffii" },
  "Audit Logs": { am: "የእንቅስቃሴ መዝገቦች", om: "Galmee Hordoffii" },
  "Job Orders": { am: "የሥራ ትዕዛዞች", om: "Ajaja Hojii" },
  "Job Order": { am: "የሥራ ትዕዛዝ", om: "Ajaja Hojii" },
  "Clients": { am: "ደንበኞች", om: "Maamiltoota" },
  "Customer": { am: "ደንበኞች", om: "Maamiltoota" },
  "Design Queue": { am: "የዲዛይን ወረፋ", om: "Tartiiba Dizaayinii" },
  "Production Queue": { am: "የምርት ወረፋ", om: "Tartiiba Oomishaa" },
  "New Approval Queue": { am: "ማረጋገጫ የሚጠብቁ", om: "Mirkaneessa Kan Eegan" },
  "Price & Payment": { am: "ዋጋ እና ክፍያ", om: "Gatiifi Kaffaltii" },
  "Payment and Pricing": { am: "ክፍያ እና የዋጋ ዝርዝር", om: "Kaffaltiifi Gatiilee" },
  "Generate Proforma": { am: "ፕሮፎርማ አውጣ", om: "Pirofoormaa Qopheessi" },
  "Generate Invoice": { am: "ደረሰኝ / ኢንቮይስ አውጣ", om: "Nagahee Qopheessi" },
  "Report": { am: "ሪፖርት", om: "Gabaasa" },
  "Reports": { am: "ሪፖርቶች", om: "Gabaasota" },
  "Finance report": { am: "የፋይናንስ ሪፖርት", om: "Gabaasa Faayinaansii" },
  "Stock Report": { am: "የእቃ ቤት ሪፖርት", om: "Gabaasa Kuusaa" },
  "Job Report": { am: "የሥራ ትዕዛዝ ሪፖርት", om: "Gabaasa Hojii" },
  "Customer Report": { am: "የደንበኞች ሪፖርት", om: "Gabaasa Maamiltootaa" },
  "Machines": { am: "ማሽኖች", om: "Maashinoota" },
  "Stock & Inventory": { am: "እቃ ቤት እና ክምችት", om: "Kuusa Meeshaa" },
  "Stock Management": { am: "የክምችት አስተዳደር", om: "Bulchiinsa Kuusaa" },
  "Low Stock Alerts": { am: "አነስተኛ ክምችት ማስጠንቀቂያ", om: "Akeekkachiisa Hanqina Kuusaa" },
  "Staff Dashboard": { am: "የሠራተኞች መቆጣጠሪያ", om: "Daashboordii Hojjettootaa" },
  "User": { am: "ተጠቃሚዎች", om: "Fayyadamtoota" },
  "Users": { am: "ተጠቃሚዎች", om: "Fayyadamtoota" },
  "Attendance": { am: "የመገኘት ክትትል", om: "Hordoffii Argama Hojii" },
  "Settings": { am: "ቅንብሮች", om: "Qindaa'ina" },
  "Profile": { am: "የግል መረጃ", om: "Eenyummaa Koo" },
  "My Profile": { am: "የግል መገለጫዬ", om: "Eenyummaa Koo" },
  "Notification (Alert)": { am: "ማሳወቂያዎች", om: "Beeksisawwan" },
  "Notifications": { am: "ማሳወቂያዎች", om: "Beeksisawwan" },
  "Permissions": { am: "የመዳረሻ ፈቃዶች", om: "Hayyama" },
  "Backup & Restore": { am: "ምትኬ እና መመለሻ", om: "Kuusaafi Deebisa" },

  // Roles
  "Admin": { am: "ዋና አስተዳዳሪ", om: "Bulchaa Olaanaa" },
  "First Manager": { am: "የመጀመሪያ ሥራ አስኪያጅ", om: "Hogganaa Tokkoffaa" },
  "Second Manager": { am: "ሁለተኛ ሥራ አስኪያጅ", om: "Hogganaa Lammaffaa" },
  "Finance": { am: "ፋይናንስ", om: "Faayinaansii" },
  "Designer": { am: "ዲዛይነር", om: "Dizaayinara" },
  "Operator": { am: "ኦፕሬተር", om: "Opareetara" },
  "Printing Operator": { am: "የህትመት ኦፕሬተር", om: "Opareetara Maxxansaa" },
  "Garment Operator": { am: "የልብስ ስፌት ኦፕሬተር", om: "Opareetara Uffataa" },
  "Operator (Printing)": { am: "የህትመት ኦፕሬተር", om: "Opareetara (Maxxansaa)" },
  "Operator (Garment)": { am: "የልብስ ኦፕሬተር", om: "Opareetara (Uffataa)" },
  "Operator (All Floors)": { am: "ኦፕሬተር (ሁሉም ክፍሎች)", om: "Opareetara (Kutaalee Hunda)" },
  "Assistant": { am: "ረዳት", om: "Gargaaraa" },
  "Storekeeper": { am: "የእቃ ቤት ኃላፊ", om: "Eegduu Kuusaa" },

  // Greetings
  "Good Morning": { am: "እንደምን አደሩ", om: "Akkam bultan" },
  "Good Afternoon": { am: "እንደምን ዋሉ", om: "Akkam ooltan" },
  "Good Evening": { am: "እንደምን አመሹ", om: "Akkam galgaltan" },
  "Management overview": { am: "የሥራ አመራር አጠቃላይ እይታ", om: "Cuunfaa Bulchiinsaa" },
  "Floor production summary": { am: "የምርት ክፍል ዕለታዊ ማጠቃለያ", om: "Cuunfaa Oomishaa" },
  "Active artwork queue": { am: "በመሠራት ላይ ያሉ የዲዛይን ሥራዎች", om: "Tartiiba Hojii Dizaayinii" },
  "Revenue breakdown & action-required settlements": { am: "የገቢ ዝርዝር እና እርምጃ የሚጠብቁ ክፍያዎች", om: "Xiinxala Galiifi Kaffaltiiwwan Eegaman" },

  // Manager / Operator / Designer / Finance Dashboard KPIs & Panels
  "Active Total Jobs": { am: "ጠቅላላ በሥራ ላይ ያሉ", om: "Hojiiwwan Hojii Irra Jiran" },
  "Pending Approval": { am: "ማረጋገጫ የሚጠብቁ", om: "Mirkaneessa Kan Eegan" },
  "In Production Jobs": { am: "በምርት ላይ ያሉ", om: "Oomisha Irra Kan Jiran" },
  "Due Today Jobs": { am: "ዛሬ የሚደርሱ ሥራዎች", om: "Hojiiwwan Har'a Xumuraman" },
  "Production Overview": { am: "የምርት ሂደት መግለጫ", om: "Haala Oomishaa" },
  "Printing Orders": { am: "የህትመት ትዕዛዞች", om: "Ajaja Maxxansaa" },
  "Garment Orders": { am: "የልብስ ትዕዛዞች", om: "Ajaja Uffataa" },
  "Sample Orders": { am: "የናሙና ትዕዛዞች", om: "Ajaja Saamuda" },
  "Recent Activities": { am: "የቅርብ ጊዜ እንቅስቃሴዎች", om: "Sochiiwwan Dhiyoo" },
  "Orders Requiring Attention": { am: "ትኩረት የሚሹ ትዕዛዞች", om: "Ajajaalee Xiyyeeffannoo Barbaadan" },
  "Low Stock": { am: "ያነሰ ክምችት", om: "Hanqina Kuusaa" },
  "Overdue Unpaid Jobs": { am: "ጊዜያቸው ያለፈ ያልተከፈሉ", om: "Kaffaltii Yeroon Darbe" },

  "Assigned Total Jobs": { am: "የተመደቡ ጠቅላላ ሥራዎች", om: "Hojiiwwan Ramadaman" },
  "New Requested Jobs": { am: "አዲስ የታዘዙ ሥራዎች", om: "Hojiiwwan Haaraa Gaafataman" },
  "Active Production Jobs": { am: "በሥራ ላይ ያሉ የምርት ትዕዛዞች", om: "Hojiiwwan Oomishaa Hojii Irra Jiran" },

  "Assigned Jobs": { am: "የተመደቡ ሥራዎች", om: "Hojiiwwan Ramadaman" },
  "In Design Jobs": { am: "በዲዛይን ላይ ያሉ", om: "Dizaayinii Irra Kan Jiran" },
  "Active Designing Jobs": { am: "በመሠራት ላይ ያሉ የዲዛይን ሥራዎች", om: "Hojiiwwan Dizaayinii Hojii Irra Jiran" },

  "Today Income": { am: "የዛሬ ገቢ", om: "Galii Har'aa" },
  "One Month Income": { am: "የወሩ ገቢ", om: "Galii Ji'a Tokkoo" },
  "Previous Month": { am: "ያለፈው ወር ገቢ", om: "Galii Ji'a Darbee" },
  "Overdue / Unpaid Income": { am: "ያልተከፈለ እና ጊዜ ያለፈበት", om: "Kaffaltii Hafeefi Yeroon Darbe" },
  "Garment": { am: "ልብስ / ጋርመንት", om: "Uffata" },
  "Printing": { am: "ህትመት", om: "Maxxansa" },
  "VAT": { am: "ተጨማሪ እሴት ታክስ (VAT)", om: "VAT" },
  "NVat": { am: "ያለ VAT (NVat)", om: "NVat" },
  "Action Required Jobs": { am: "እርምጃ የሚጠብቁ ትዕዛዞች", om: "Hojiiwwan Tarkaanfii Eegan" },

  // Common Table Headers & Actions
  "Job ID": { am: "የሥራ መለያ", om: "Lakkoofsa Hojii" },
  "Job ID / No": { am: "የሥራ መለያ ቁጥር", om: "Lakkoofsa Hojii" },
  "Job Description": { am: "የሥራው ዝርዝር", om: "Ibsa Hojii" },
  "Job Description / Type": { am: "የሥራው ዓይነት / ዝርዝር", om: "Gosaafi Ibsa Hojii" },
  "Dimensions / Quantity": { am: "መጠን / ብዛት", om: "Hangaafi Baay'ina" },
  "Quantity": { am: "ብዛት", om: "Baay'ina" },
  "Unit": { am: "መለኪያ", om: "Safartuu" },
  "Status": { am: "ሁኔታ", om: "Haala" },
  "Priority": { am: "ቅድሚያ", om: "Dursa" },
  "Due Date": { am: "መጨረሻ ቀን", om: "Guyyaa Xumuraa" },
  "Due Date & Time": { am: "መጨረሻ ቀን እና ሰዓት", om: "Guyyaafi Sa'aatii Xumuraa" },
  "Payment Status": { am: "የክፍያ ሁኔታ", om: "Haala Kaffaltii" },
  "Paid": { am: "የተከፈለ", om: "Kan Kaffalame" },
  "Remaining": { am: "ቀሪ ሂሳብ", om: "Kan Hafe" },
  "Action": { am: "እርምጃ", om: "Tarkaanfii" },
  "Wait": { am: "አቆይ", om: "Tursiisi" },
  "Waiting": { am: "በመጠበቅ ላይ", om: "Eegaa Jira" },
  "Start": { am: "ጀምር", om: "Jalqabi" },
  "Start Design": { am: "ዲዛይን ጀምር", om: "Dizaayinii Jalqabi" },
  "Hold": { am: "አግድ / አቁም", om: "Dhaabi" },
  "Complete": { am: "አጠናቅ", om: "Xumuri" },
  "Deliver": { am: "አስረክብ", om: "Geessi" },
  "Send Invoice": { am: "ኢንቮይስ ላክ", om: "Nagahee Ergi" },
  "Refresh": { am: "አድስ", om: "Haaromsi" },
  "Cancel": { am: "ሰርዝ", om: "Haquu" },

  // Profile & Settings
  "Manage your account information and security": {
    am: "የመለያዎን መረጃ እና የይለፍ ቃል ደህንነት ያስተዳድሩ",
    om: "Odeeffannoo eenyummaafi nageenya kee bulchi",
  },
  "Manage your profile, notifications, and access controls.": {
    am: "የግል መረጃዎን፣ ማሳወቂያዎችዎን እና የመዳረሻ ፈቃዶችን ያቀናብሩ።",
    om: "Eenyummaa, beeksisawwaniifi hayyama to'annoo qindeessi.",
  },
  "Appearance & accessibility": { am: "የገጽታ እና ተደራሽነት ምርጫዎች", om: "Bifaafi Mijataa" },
  "Settings apply immediately on this browser and are saved for your account only.": {
    am: "ቅንብሮች በዚህ አሳሽ ላይ ወዲያውኑ ይተገበራሉ፤ ለእርስዎ መለያ ብቻ ተለይተው ይቀመጣሉ።",
    om: "Qindaa'inni kun battalumatti hojiirra oola; herrega keetiif qofa addatti olkaa'ama.",
  },
  "Language": { am: "ቋንቋ", om: "Afaan" },
  "App font": { am: "የጽሑፍ ቅርጽ", om: "Boca Qubee" },
  "Theme": { am: "ገጽታ (Theme)", om: "Bifa (Theme)" },
  "Text size": { am: "የጽሑፍ መጠን", om: "Guddina Qubee" },
  "App brightness": { am: "የገጽታ ብርሃን", om: "Ifa Fuulaa" },
  "Reset appearance": { am: "ወደ መጀመሪያው መልስ", om: "Gara Jalqabaatti Deebisi" },

  // Auth / Login
  "Welcome Back!": { am: "እንኳን በደህና ተመለሱ!", om: "Baga Nagaan Deebitan!" },
  "Sign in to continue to your account": { am: "ወደ ሥራ መለያዎ ለመግባት ይግቡ", om: "Itti fufuuf gara herrega keetti seeni" },
  "Email": { am: "ኢሜይል", om: "Imeelii" },
  "Password": { am: "የይለፍ ቃል", om: "Jecha Darbii" },
  "Remember me": { am: "አስታውሰኝ", om: "Na yaadadhu" },
  "Forgot password?": { am: "የይለፍ ቃል ረሱ?", om: "Jecha darbii dagattee?" },
  "Sign In": { am: "ግባ", om: "Seeni" },
};

export function translateText(key, lang = "en") {
  if (!key) return "";
  if (lang === "en") return key;
  const entry = DICT[key];
  if (entry && entry[lang]) return entry[lang];
  return key;
}

export default DICT;
