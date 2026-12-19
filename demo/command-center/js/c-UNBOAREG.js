var e=n=>{let t=String(n||"").trim(),s=t.split(/\s[-–—]\s/);if(s.length>1)return s[s.length-1].trim();let r=t.match(/,\s?[A-Z]{2}\s?[-–]\s?(.+)$/);return(r?r[1]:t).trim()};export{e as a};
