(()=>{
'use strict';
const initialize=()=>{
const root=document.documentElement;
const $=id=>document.getElementById(id);
const dict=()=>window.KB_HOME_I18N?.[root.dataset.language]||window.KB_HOME_I18N?.hu||{};
const homeHeader=$('header');
if(window.KB_SITE_RUNTIME?.claimInitialization(homeHeader,'home-core')===false)return;
const header=homeHeader,seasonBtn=$('seasonBtn'),seasonPop=$('seasonPop'),seasonLabel=$('seasonLabel'),seasonAuto=$('seasonAuto');
const themeBtn=$('themeBtn'),themeEmoji=$('themeEmoji'),themeLabel=$('themeLabel');
const accessBtn=$('accessBtn'),langBtn=$('langBtn'),langPop=$('langPop'),langLabel=$('langLabel');
const lawBanner=$('languageLawBanner'),lawTitle=$('languageLawTitle'),lawText=$('languageLawText');
const law={en:{title:'Important: Hungarian rules',text:'Financial and tax calculations on this site follow Hungarian legislation and Hungarian calculation rules. Changing the display language does not change the legal jurisdiction of a calculation.'},de:{title:'Wichtig: ungarische Regeln',text:'Finanz- und Steuerberechnungen auf dieser Website erfolgen nach ungarischem Recht und ungarischen Berechnungsregeln. Die gewählte Anzeigesprache ändert nicht die rechtliche Grundlage der Berechnung.'}};
function seasonForNow(){const m=new Date().getMonth()+1;return m>=3&&m<=5?'spring':m>=6&&m<=8?'summer':m>=9&&m<=11?'autumn':'winter'}
function setSeason(season) {
  root.dataset.season = season;
  const translations = dict();
  if (seasonLabel) seasonLabel.textContent = translations[season] || season;

  seasonPop?.querySelectorAll('button[data-season]').forEach(option => {
    const selected = option.dataset.season === season;
    option.classList.toggle('active', selected);
    option.setAttribute('aria-pressed', String(selected));
  });

  document.querySelectorAll('[data-season-text]').forEach(element => {
    const key = element.dataset.seasonText;
    element.textContent = translations[key] || key;
  });
}
function renderTheme(t){const dark=t==='dark';if(themeEmoji)themeEmoji.textContent=dark?'☀':'☾';if(themeLabel)themeLabel.textContent=dark?(dict().themeLight||'Világos'):(dict().themeDark||'Sötét');if(themeBtn){themeBtn.setAttribute('aria-pressed',String(dark));themeBtn.title=dark?(dict().themeLightTitle||'Világos mód'):(dict().themeDarkTitle||'Sötét mód')}}
function setTheme(t,persist=false){if(window.KB_THEME){window.KB_THEME.set(t,persist);return}root.dataset.theme=t==='dark'?'dark':'light';root.style.colorScheme=root.dataset.theme;if(persist){try{localStorage.setItem('kalkulatorbazis-theme',root.dataset.theme)}catch(_){}}renderTheme(root.dataset.theme)}
document.addEventListener('kb:theme-changed',event=>renderTheme(event.detail.theme));
themeBtn?.addEventListener('click',()=>setTheme(root.dataset.theme==='dark'?'light':'dark',true));
function setAccessibility(on,persist=true){root.dataset.accessibility=on?'on':'off';accessBtn?.setAttribute('aria-pressed',String(on));if(accessBtn)accessBtn.title=on?(dict().accessNormalTitle||'Normál nézet'):(dict().accessTitle||'Akadálymentes nézet');if(persist){try{localStorage.setItem('kb-prototype-accessibility',on?'on':'off')}catch(_){}}}
const originalMetadata=new Map();
function localizeMetadata(language){
 const api=window.KB_FINAL_PAGE_LOCALE;if(!api)return;
 const localize=value=>typeof value==='string'?api.translate(value,language)??value:Array.isArray(value)?value.map(localize):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([key,item])=>[key,key==='inLanguage'&&language!=='hu'?(language==='en'?'en-GB':'de-DE'):localize(item)])):value;
 document.querySelectorAll('title,meta[name="description"],meta[property="og:title"],meta[property="og:description"],meta[name="twitter:title"],meta[name="twitter:description"],script[type="application/ld+json"]').forEach(element=>{
  const text=element.matches('title,script'),source=originalMetadata.has(element)?originalMetadata.get(element):(text?element.textContent:element.content);originalMetadata.set(element,source);
  let value=api.translate(source,language)??source;if(element.matches('script')){try{value=JSON.stringify(localize(JSON.parse(source)))}catch{value=source}}
  if(text)element.textContent=value;else element.content=value;
 });
}
function applyLanguage(lang,persist=false){if(!window.KB_HOME_I18N?.[lang])lang='hu';if(persist){window.KB_SITE_LANGUAGE?.set(lang);root.dataset.kbPreferredLanguage=lang;}root.dataset.language=lang;root.lang=lang;localizeMetadata(lang);const d=dict();if(langLabel)langLabel.textContent=lang.toUpperCase();document.querySelectorAll('[data-i18n]').forEach(e=>{const v=d[e.dataset.i18n];if(v!=null)e.textContent=v});document.querySelectorAll('[data-i18n-placeholder]').forEach(e=>{const v=d[e.dataset.i18nPlaceholder];if(v!=null)e.placeholder=v});document.querySelectorAll('[data-i18n-title]').forEach(e=>{const v=d[e.dataset.i18nTitle];if(v!=null)e.title=v});document.querySelectorAll('[data-i18n-aria]').forEach(e=>{const v=d[e.dataset.i18nAria];if(v!=null)e.setAttribute('aria-label',v)});document.querySelectorAll('[data-lang]').forEach(b=>{const selected=b.dataset.lang===lang;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected))});if(lawBanner){lawBanner.hidden=lang==='hu';const c=law[lang];if(c){lawTitle.textContent=c.title;lawText.textContent=c.text}else{lawTitle.textContent='';lawText.textContent=''}}document.querySelectorAll('[data-jurisdiction-note]').forEach(n=>{const c=law[lang];n.hidden=lang==='hu';n.textContent=c?c.text:''});setTheme(root.dataset.theme||'light');setSeason(root.dataset.season||seasonForNow());setAccessibility(root.dataset.accessibility==='on',false);document.dispatchEvent(new CustomEvent('kb:language-changed',{detail:{language:lang}}))}
document.addEventListener("kb:locale-data-ready",()=>applyLanguage(root.dataset.language||"hu"));
const menuBtn = document.querySelector('.menu-btn');
const nav = document.querySelector('.nav');
function setMenuOpen(open) {
  nav?.classList.toggle('mobile-open', open);
  menuBtn?.setAttribute('aria-expanded', String(Boolean(nav && open)));
}
setMenuOpen(false);
menuBtn?.addEventListener('click', () => {
  pickers.forEach(closePicker);
  setMenuOpen(!nav?.classList.contains('mobile-open'));
});
const pickers=[{button:seasonBtn,panel:seasonPop},{button:langBtn,panel:langPop}];
function closePicker(p){p.panel?.classList.remove('open');if(p.panel)p.panel.hidden=true;p.button?.setAttribute('aria-expanded','false')}
function positionPicker(p){
 if(!p.button||!p.panel)return;
 const rect=p.button.getBoundingClientRect(),gap=12;
 const width=p.panel.getBoundingClientRect().width;
 const left=Math.max(gap,Math.min(rect.right-width,window.innerWidth-width-gap));
 p.panel.style.setProperty('left',left+'px','important');
 p.panel.style.setProperty('right','auto','important');
 p.panel.style.setProperty('top',Math.min(rect.bottom+10,window.innerHeight-gap)+'px','important');
 p.panel.style.maxHeight=Math.max(0,window.innerHeight-rect.bottom-22)+'px';
}
pickers.forEach(p=>{
 closePicker(p);p.button?.setAttribute('aria-controls',p.panel?.id||'');
 p.button?.addEventListener('click',e=>{
  e.stopPropagation();const opening=!p.panel?.classList.contains('open');
  pickers.forEach(closePicker);
  if(opening&&p.panel){setMenuOpen(false);p.panel.hidden=false;p.panel.classList.add('open');p.button.setAttribute('aria-expanded','true');positionPicker(p)}
 });
});
seasonPop?.addEventListener('click',e=>{const b=e.target.closest('button[data-season]');if(b){setSeason(b.dataset.season);closePicker(pickers[0])}});
seasonAuto?.addEventListener('click',()=>{setSeason(seasonForNow());closePicker(pickers[0])});
langPop?.addEventListener('click',e=>{const b=e.target.closest('[data-lang]');if(b){applyLanguage(b.dataset.lang,true);closePicker(pickers[1])}});
document.addEventListener('click',e=>{pickers.forEach(p=>{if(!p.panel?.contains(e.target)&&!p.button?.contains(e.target))closePicker(p)})});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;

  const picker = pickers.find(({ panel }) => panel?.classList.contains('open'));
  if (picker) {
    closePicker(picker);
    picker.button?.focus();
  } else if (nav?.classList.contains('mobile-open')) {
    setMenuOpen(false);
    menuBtn?.focus();
  }
});
window.addEventListener('resize',()=>pickers.forEach(p=>{if(p.panel?.classList.contains('open'))positionPicker(p)}));
accessBtn?.addEventListener('click',()=>setAccessibility(root.dataset.accessibility!=='on'));
window.addEventListener('scroll',()=>header?.classList.toggle('scrolled',scrollY>40),{passive:true});
const io='IntersectionObserver'in window?new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add('visible');io.unobserve(x.target)}}),{threshold:.12}):null;document.querySelectorAll('.reveal').forEach(el=>io?io.observe(el):el.classList.add('visible'));
try{root.dataset.accessibility=localStorage.getItem('kb-prototype-accessibility')==='on'?'on':'off'}catch(_){root.dataset.accessibility='off'}applyLanguage(window.KB_SITE_LANGUAGE?.get()||'hu');setSeason(seasonForNow());setTheme(root.dataset.theme||'light');
};
if(window.KB_SITE_RUNTIME)window.KB_SITE_RUNTIME.registerHomeInitializer('home-redesign-core.js',initialize);else initialize();
})();
