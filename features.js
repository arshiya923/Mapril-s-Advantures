'use strict'
const prefsKey='mapril.preferences.'+location.pathname
const persian=false
let dark=false
try{({dark=false}=JSON.parse(localStorage.getItem(prefsKey)||'{}'))}catch{}
function initFeatures(){
 $('#settings').onclick=preferences
 applyPrefs()
 if(deployed&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>notify(tr('Offline mode unavailable')))
}
// Increment for each release with new notes, independently of cache rebuilds.
const notesRelease='keepsakes-1'
function showReleaseNotes(){
 const popup=$('#releaseNotes')
 if(!deployed||!remote||remote.notesSeen||document.hidden||document.querySelector('dialog[open]'))return
 const key='mapril.notes.'+location.pathname+'.'+me()
 try{if(localStorage.getItem(key)===notesRelease){remote.notesSeen=true;return}}catch{}
 popup.showModal()
 remote.notesSeen=true
 try{localStorage.setItem(key,notesRelease)}catch{}
}
document.addEventListener('close',()=>queueMicrotask(showReleaseNotes),true)
document.addEventListener('visibilitychange',showReleaseNotes)
document.querySelector('#releaseNotes button').onclick=()=>$('#releaseNotes').close()

function renderTogether(){
 const el=$('#together'),since=remote?.sharedList.since||meta.since
 if(deployed&&!remote){el.hidden=true;el.replaceChildren();return}
 const portrait=duckPortrait
 const name=n=>'<bdi>'+esc(who(n))+'</bdi>'
 const names='<div class="couple">'+portrait(0)+'<div class="names'+(who(0).length+who(1).length>14?' longNames':'')+'">'+name(0)+'<span class="heartbeat" role="img" dir="ltr"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle class="completion" cx="50" cy="50" r="46" pathLength="100" stroke-dasharray="100" transform="rotate(-90 50 50)"/></svg><i>♥</i><strong></strong><small></small></span>'+name(1)+'</div>'+portrait(1)+'</div>'
 const days=since?Math.max(0,Math.round((Date.parse(day())-Date.parse(since))/86400000)):0
 el.hidden=false
 const markup=names+(since?'<div class="anniversary"><span>'+tr('Together since')+' <time datetime="'+esc(since)+'">'+esc(displayDate(since))+'</time></span><strong>'+days.toLocaleString(persian?'fa-IR':'en-US')+' '+tr('days together')+'</strong></div>':'')
 if(el.banner!==markup||!el.firstChild){
  el.innerHTML=markup
  el.banner=markup
  prepareDucks(el)
 }
 updateCoupleExtras()
 updateMilestone(el,since,days)
 const ring=el.querySelector('.heartbeat'),total=tasks.length,done=tasks.filter(t=>t.done).length
 const percent=total?done*100/total:0
 const label=done+' of '+total+' adventures completed'
 if(ring.getAttribute('aria-label')===label)return
 ring.setAttribute('aria-label',label)
 ring.title=label
 ring.querySelector('strong').textContent=Math.round(percent)+'%'
 ring.querySelector('small').textContent=done+' of '+total
 const arc=ring.querySelector('.completion')
 arc.getBoundingClientRect()
 arc.style.strokeDashoffset=100-percent
 arc.style.opacity=done?'1':'0'
}
function calendarFile(t){
 const clean=t.title.replace(/[\\;,]/g,'\\$&').replace(/[\r\n]+/g,' ')
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Mapril//Adventures//EN','BEGIN:VEVENT','UID:'+uid()+'@mapril','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','DTSTART;VALUE=DATE:'+t.date.replaceAll('-',''),'SUMMARY:'+clean,'END:VEVENT','END:VCALENDAR','']
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar'}))
 link.download='adventure.ics'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
function preferences(){
 const signOut=remote?'<button id="disconnect" type="button">'+icon('signOut')+'Sign out</button>':''
 showPanel('Preferences','<button id="themePreference" type="button"></button>'+signOut)
 if(remote)$('#disconnect').onclick=()=>endSession()
 if(remote)kisses.preferences()
 seasonalPreference()
 listOptions()
 wardrobe()
 if(remote)duckPreferences()
 themes.preference()
}
const translations={
 'Photo':'عکس','Add photos':'افزودن عکس','Could not read this photo':'خواندن عکس ممکن نشد',
 'Not set':'تعیین نشده','Shamsi':'شمسی','Choose a date':'انتخاب تاریخ','Previous month or year':'ماه یا سال قبل','Next month or year':'ماه یا سال بعد','Choose month':'انتخاب ماه','Back to dates':'بازگشت به روزها',
 'Together since':'با هم از','Sync paused · Refresh in Preferences':'همگام‌سازی متوقف شد، از تنظیمات تازه‌سازی کنید',
 'Choose your theme':'پوسته خود را انتخاب کنید','Theme':'پوسته','Change theme':'تغییر پوسته','Light':'روشن','Dark':'تیره','Romantic':'عاشقانه','Preview':'پیش‌نمایش','Back to themes':'بازگشت به پوسته‌ها','Use theme':'انتخاب پوسته','Saving…':'در حال ذخیره…','Theme saved':'پوسته ذخیره شد','Save failed. Try again.':'ذخیره نشد. دوباره تلاش کنید.','Previous theme':'پوسته قبلی','Next theme':'پوسته بعدی','Your theme':'پوسته شما','Theme filters':'فیلتر پوسته‌ها',
 'Sign out':'خروج از حساب','Stay signed in for 5 years':'تا ۵ سال وارد بمانید','Anyone using this browser can open your list.':'هر کسی که از این مرورگر استفاده کند می‌تواند فهرست شما را ببیند.','Signed in until':'ورود معتبر تا','Session ended. Sign in again.':'نشست پایان یافت. دوباره وارد شوید.','Only signed in for this tab.':'ورود فقط برای این زبانه است.','Restoring session…':'در حال بازیابی نشست…',

 'Memory':'خاطره','days left':'روز مانده','All places':'همه مکان‌ها','Travel wishlist':'مقصدهای آینده','No coordinates':'بدون مختصات','Add a long-term dream':'افزودن آرزوی بلندمدت','Ready to reschedule':'نیاز به برنامه‌ریزی دوباره','Export my version':'ذخیره نسخه من','Use GitHub version':'استفاده از نسخه گیت‌هاب','GitHub changed while you were offline. Your edits are safe here.':'فهرست گیت‌هاب تغییر کرده است. تغییرات آفلاین اینجا محفوظ است.','Export your version first to keep a copy.':'ابتدا نسخه خود را ذخیره کنید.','Discard offline edits?':'تغییرات آفلاین کنار گذاشته شود؟','Are you sure?':'مطمئنی؟','Star':'ستاره','Unstar':'حذف ستاره','Details':'جزئیات','Mark as planned':'بازگشت به برنامه','Enter a name':'نام را وارد کنید','Enter an adventure':'عنوان ماجراجویی را وارد کنید','Enter both coordinates':'هر دو مختصات را وارد کنید','Pick a target date':'تاریخ هدف را انتخاب کنید','Import backup?':'نسخه پشتیبان بازیابی شود؟','Import':'بازیابی','new adventures':'ماجراجویی تازه','Backup imported':'نسخه پشتیبان بازیابی شد','No new adventures':'ماجراجویی جدیدی وجود ندارد','Undo':'بازگردانی','Sync paused · Open Shared to refresh':'همگام‌سازی متوقف شد. فهرست مشترک را به‌روز کنید.','Saving to GitHub…':'در حال ذخیره در گیت‌هاب…','· Up to date':'· به‌روز','Checking for changes…':'در حال بررسی تغییرات…','Connected · Your first addition starts the shared list':'متصل شد. اولین ماجراجویی را اضافه کنید.',

 'Keep an encrypted offline copy on this device':'ذخیره نسخه رمزگذاری شده روی این دستگاه','Remove offline copy':'حذف نسخه آفلاین','Offline copy removed':'نسخه آفلاین حذف شد','On this device':'روی این دستگاه','Waiting to sync':'در انتظار همگام‌سازی','Offline · Saved on this device':'آفلاین · روی این دستگاه ذخیره شد','Lock and unlock online to sync your edits.':'برای همگام‌سازی پس از اتصال دوباره وارد شوید.',
 'Today':'امروز','Plan this day':'برنامه برای امروز','Tag contains':'برچسب شامل','Custom achievement':'دستاورد دلخواه','Photos':'عکس‌ها','Print recap':'چاپ مرور سال','Enter a valid Jalali date':'تاریخ شمسی معتبر وارد کنید','Comments':'گفت‌وگو','Add a comment':'افزودن دیدگاه',
 'Previous local backup':'نسخه محلی قبلی','No previous local version yet.':'نسخه محلی قبلی وجود ندارد.','Opening shared list…':'در حال باز کردن فهرست…','Check your phone number and password.':'شماره و گذرواژه را بررسی کنید.','Surprise':'غافلگیری','Added to the list':'به فهرست افزوده شد','Scheduled for today':'برای امروز برنامه‌ریزی شد','The Beginning':'آغاز','Double Digits':'دو رقمی','Explorers':'کاوشگران','Foodies':'شکم‌گردها','Early Birds':'سحرخیزها','Spontaneous Souls':'دل‌های آزاد','Memory Keepers':'حافظان خاطره','The Century':'صدتایی','52 dates challenge':'چالش ۵۲ قرار','Sealed until the date above':'تا تاریخ بالا بسته است','Updated our journal':'دفتر ما به‌روز شد','Removed adventures':'ماجراجویی‌ها حذف شدند','Adventure deleted':'ماجراجویی حذف شد','Rose':'صورتی','Pine':'سبز','Ocean':'آبی','Plum':'بنفش','Amber':'کهربایی','We did it all!':'همه را انجام دادیم!','Time to dream up our next adventure.':'وقت آرزوی بعدی است.','Adventures to remember':'خاطرات ما','Check off an adventure to save it here.':'ماجراجویی‌ها را پس از انجام علامت بزنید.',

 'List':'فهرست','Home':'خانه','Date jar':'قرعه‌کشی','Map':'نقشه','Memories':'خاطرات','Us':'ما','Our story':'داستان ما','Just the two of us':'فقط من و تو','Our bucket list':'آرزوهای ما','Our next adventure…':'ماجراجویی بعدی…','Add':'افزودن','All':'همه','Done':'انجام شده','To do':'پیش رو','Both':'هر دو','Filters':'فیلترها','Sort':'مرتب‌سازی','Newest first':'جدیدترین','Oldest first':'قدیمی‌ترین','Starred first':'ستاره‌دارها','A–Z':'الفبایی','Shared list':'مشترک','Shared':'مشترک','Saved on this device only':'فقط روی این دستگاه','Search adventures':'جستجوی ماجراجویی‌ها','Where shall we start?':'از کجا شروع کنیم؟','Add a dream of your own or pick an idea below.':'آرزویی بنویس یا از این ایده‌ها انتخاب کن.','Picnic at sunset':'پیک‌نیک هنگام غروب','Take a pottery class':'کلاس سفالگری','See the northern lights':'تماشای شفق قطبی','Our profiles':'نمایه‌های ما','Preferences':'تنظیمات','Export backup':'ذخیره نسخه پشتیبان','Import backup':'بازیابی نسخه پشتیبان','Dark mode':'حالت تاریک','Jalali dates':'تاریخ شمسی','Dates are entered in the Gregorian calendar.':'تاریخ‌ها را به میلادی وارد کنید.','Choose who is using this device':'کاربر دستگاه را انتخاب کن','Editing your profile':'ویرایش نمایه شما','Name':'نام','Nickname':'نام مستعار','Avatar':'تصویر','Color':'رنگ','Currency':'واحد پول','Save':'ذخیره','Suggested by':'پیشنهاد از','Together':'با هم','Partner 1':'نفر اول','Partner 2':'نفر دوم','Adventure':'ماجراجویی','New adventure':'ماجراجویی جدید','Edit adventure':'ویرایش ماجراجویی','Category':'دسته','All categories':'همه دسته‌ها','Other':'سایر','Travel':'سفر','Food':'غذا','Outdoors':'طبیعت','Entertainment':'سرگرمی','Romantic':'عاشقانه','Creative':'خلاقانه','At home':'در خانه','Luxury':'لوکس','Challenges':'چالش‌ها','Personal growth':'رشد فردی','Surprises':'غافلگیری','Spontaneous':'بدون برنامه','Future us':'آینده ما','Dreaming':'آرزو','Planning':'برنامه‌ریزی','Scheduled':'زمان‌بندی شده','Experienced':'تجربه شده','Do it again':'تکرار کنیم','Status':'وضعیت','Priority':'اولویت','Normal':'معمولی','High':'بالا','Low':'پایین','Target date':'تاریخ هدف','Description':'توضیحات','Tags':'برچسب‌ها','Estimated cost':'هزینه تقریبی','Place & cover':'مکان و عکس','Location':'محل','Country':'کشور','City':'شهر','Latitude':'عرض جغرافیایی','Longitude':'طول جغرافیایی','Distance (km)':'فاصله (کیلومتر)','Cover image':'عکس روی جلد','Difficulty':'سختی','Season':'فصل','Any season':'تمام فصل‌ها','Spring':'بهار','Summer':'تابستان','Autumn':'پاییز','Winter':'زمستان','Setting':'محیط','Indoor':'داخل','Outdoor':'بیرون','Mood':'حال و هوا','Playful':'بازیگوش','Relaxed':'آرام','Adventurous':'ماجراجویانه','Minutes':'دقیقه','Surprise reveal':'زمان غافلگیری','Links':'پیوندها','Checklist · one item per line':'فهرست کارها، هر مورد یک خط','My notes (shared)':'یادداشت من (مشترک)','My comment':'نظر من','Savings':'پس‌انداز','Savings target':'هدف پس‌انداز','My contribution':'سهم من','Memory book':'دفتر خاطرات','Experienced on':'تاریخ تجربه','Actual cost':'هزینه نهایی','Expense breakdown':'ریز هزینه‌ها','My rating':'امتیاز من','Do it again?':'دوباره انجام دهیم؟','Favorite moment':'بهترین لحظه','My reflection':'خاطره من','Our first':'اولین تجربه','Before photo':'عکس قبل','After photo':'عکس بعد','Add to calendar':'افزودن به تقویم','Reset':'بازنشانی','Perfect match':'علاقه مشترک','Hearts':'علاقه‌ها','My likes':'علاقه‌های من','Perfect matches':'علاقه‌های مشترک','Dreams':'آرزوها','Coming up':'برنامه‌های پیش رو','Set our anniversary':'ثبت سالگرد','Set a target date on an adventure to see it here.':'برای دیدن برنامه‌ها تاریخ هدف را تعیین کن.','Our numbers':'آمار ما','Top category':'دسته محبوب','Top season':'فصل محبوب','Cities':'شهرها','Countries':'کشورها','Pins':'نشان‌ها','Spent':'مجموع هزینه','Distance':'فاصله','Pick a date':'انتخاب برنامه','Surprise us':'غافلگیرمان کن','Let’s do it':'بریم','Reroll':'دوباره','Budget':'بودجه','All years':'همه سال‌ها','Visited':'رفته‌ایم','Planned':'پیش رو','Add latitude and longitude in Place & cover to drop a pin.':'در بخش مکان و عکس مختصات وارد کن.','Timeline':'خط زمانی','Firsts':'اولین‌ها','Again':'دوباره','Year in review':'مرور سال','Plan again':'برنامه‌ریزی دوباره','Your completed adventures will appear here.':'تجربه‌های تکمیل‌شده را اینجا می‌بینی.','Activity':'فعالیت‌ها','Love note or time capsule':'نامه عاشقانه یا کپسول زمان','New challenge':'چالش جدید','Message':'پیام','Open on':'تاریخ بازگشایی','Challenge':'چالش','Month':'ماه','Target':'هدف','Remove':'حذف','Our shared list':'فهرست مشترک ما','Phone number':'شماره تلفن','Password':'گذرواژه','Unlock':'ورود','Use local list':'فهرست محلی','Lock list':'قفل فهرست','Refresh':'به‌روزرسانی','Close':'بستن','Edit':'ویرایش','Delete':'حذف','Like':'دوست دارم','Unlike':'حذف علاقه','Complete':'تکمیل','Easy':'آسان','Hard':'سخت','Moderate':'متوسط','Yes':'بله','No':'خیر','Maybe':'شاید','No matches':'موردی پیدا نشد','Change your search or filters to see more adventures.':'جستجو یا فیلترها را تغییر بده.','days together':'روز با هم','days until our anniversary':'روز تا سالگرد','this month':'این ماه','Busiest year':'فعال‌ترین سال','remaining':'باقی‌مانده','Favorites':'محبوب‌ها','Cancel':'لغو','Updated':'ویرایش','Added':'افزودن','Before':'قبل','After':'بعد','Update':'به‌روزرسانی','No plans fit. Try fewer filters or add a new adventure.':'برنامه‌ای پیدا نشد. فیلترها را کمتر کن یا ماجراجویی اضافه کن.','Surprises are hidden in the app only. Both partners have repository access.':'غافلگیری‌ها فقط در برنامه پنهان‌اند. هر دو نفر به مخزن دسترسی دارند.'
}
function tr(key){return persian&&Object.hasOwn(translations,key)?translations[key]:key}
const labels=new Map()
function applyPrefs(){
 $('#settings').title=tr('Preferences')
 $('#settings').setAttribute('aria-label',tr('Preferences'))
 const root=document.documentElement
 root.lang=persian?'fa':'en';root.dir=persian?'rtl':'ltr'
 themes.refresh()
 for(const node of document.querySelectorAll('#date,.hero h1,#add button,nav button,.sort option,#filters span,#ideas button,#credentials label')){
  for(const child of node.childNodes)if(child.nodeType===3&&child.nodeValue.trim()){
   if(!labels.has(child))labels.set(child,child.nodeValue.trim())
   child.nodeValue=tr(labels.get(child))
  }
 }
 $('#passphrase').placeholder=persian?'گذرواژه شما':'Your personal password'
 $('#query').placeholder=tr('Search adventures')
 $('#title').placeholder=tr('Our next adventure…')
}
function translatePage(){
 if(!remote&&db)$('#mode').textContent=tr('Saved on this device only')
 if(!persian)return
 if(remote)$('#mode').textContent=tr($('#mode').textContent)
 for(const el of document.querySelectorAll('#empty h2,#empty p'))el.textContent=tr(el.textContent)
 $('footer span').textContent=tasks.filter(t=>t.done).length+' از '+tasks.length+' ماجراجویی'
}
