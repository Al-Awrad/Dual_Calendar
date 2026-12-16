'use strict';
let arabic=false;
const tr=(en,ar)=>arabic?ar:en;
const locale=()=>tr('en-US','ar-EG-u-ca-gregory-nu-arab');
const num=value=>arabic?String(value).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]):String(value);
const hijriNamesAr=['محرم','صفر','ربيع الأول','ربيع الآخر','جمادى الأولى','جمادى الآخرة','رجب','شعبان','رمضان','شوال','ذو القعدة','ذو الحجة'];
const hijriName=i=>arabic?hijriNamesAr[i]:monthNames[i];
const monthAH=h=>hijriName(h.month)+' '+num(h.year)+tr(' AH',' هـ');
const eventNames={
    'Islamic New Year':'رأس السنة الهجرية',
    'Day of Ashura':'يوم عاشوراء',
    "Mawlid al-Nabi (Prophet's Birthday)":'المولد النبوي الشريف',
    "Isra and Mi'raj":'الإسراء والمعراج',
    "Laylat al-Bara'at":'ليلة النصف من شعبان',
    'Start of Ramadan':'أول رمضان',
    'Laylat al-Qadr (possible)':'ليلة يُرجى أن تكون ليلة القدر',
    'Eid al-Fitr':'عيد الفطر',
    'Start of Hajj':'يوم التروية (بداية الحج)',
    'Day of Arafah':'يوم عرفة',
    'Eid al-Adha':'عيد الأضحى',
    'Hajj Season':'موسم الحج',
    'First Ten Days of Dhul-Hijjah (Blessed Days)':'العشر الأوائل من ذي الحجة',
    "New Year's Day":'رأس السنة الميلادية',
    "Valentine's Day":'عيد الحب',
    'Independence Day (US)':'عيد الاستقلال الأمريكي',
    'Halloween':'الهالوين',
    'Christmas Day':'عيد الميلاد المجيد'
};
// Only translate leaf nodes marked explicitly in the template.
function translatePage(){
    document.documentElement.lang=tr('en','ar');
    document.documentElement.dir=tr('ltr','rtl');
    document.title=tr('Dual Calendar · Gregorian & Hijri','التقويم المزدوج · الميلادي والهجري');
    document.querySelectorAll('[data-ar]').forEach(el=>{
        if(el.dataset.en===undefined)el.dataset.en=el.textContent;
        el.textContent=tr(el.dataset.en,el.dataset.ar);
    });
    $('language').textContent=tr('Arabic','الإنجليزية');
    $('language').title=tr('Change language','تغيير اللغة');
    $('dateInput').disabled=arabic;
    $('dateInput').hidden=arabic;
    $('arDate').hidden=!arabic;
    $('manual').disabled=arabic;
}
// Localized controls avoid browser date and AM/PM text in the device language.
function fillChoices(id,low,high,value,format=num){
    const select=$(id);
    select.replaceChildren();
    for(let i=low;i<=high;i++)select.add(new Option(format(i),String(i)));
    select.value=String(Math.min(high,Math.max(low,value)));
}
function populateDate(d){
    fillChoices('year',1937,2077,d.getUTCFullYear());
    fillChoices('month',0,11,d.getUTCMonth(),m=>civilFmt(dayNo(2020,m,1),{month:'long'}));
    populateDays(d.getUTCDate());
}
function populateDays(preferred){
    const y=+$('year').value,m=+$('month').value;
    const last=civil(dayNo(y,m+1,0)).getUTCDate();
    fillChoices('day',1,last,preferred);
    $('pickerError').textContent='';
}
function populateTime(value){
    const [h,m]=value.split(':').map(Number);
    const two=v=>num(String(v).padStart(2,'0'));
    fillChoices('hours',0,23,h,two);
    fillChoices('minutes',0,59,m,two);
}
function localZoneName(){
    if(!arabic)return zone.replaceAll('_',' ');
    return new Intl.DateTimeFormat(locale(),{timeZoneName:'long'}).formatToParts(new Date())
        .find(v=>v.type==='timeZoneName')?.value.replace(/GMT|UTC/g,'توقيت غرينتش')||'التوقيت المحلي';
}
