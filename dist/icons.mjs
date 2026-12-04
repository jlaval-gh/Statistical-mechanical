const paths={
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 lab:'<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8m-4-3v3M6 13l3-3 3 2 5-5"/>',
 chart:'<path d="M3 3v17h18M7 15l4-5 4 2 5-7"/>',
 book:'<path d="M12 6C9 4 5 3.8 2.5 4.5v14c3-.7 6.5-.3 9.5 1.5 3-1.8 6.5-2.2 9.5-1.5v-14C19 3.8 15 4 12 6Zm0 0v14"/>',
 snow:'<path d="M12 2v20M3.4 7l17.2 10M3.4 17 20.6 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4m10 14-1-4 4-1M7 19l1-4-4-1M20 10l-4-1 1-4"/>',
 blocks:'<path d="m12 2 5 3v6l-5 3-5-3V5Zm-5 9-5 3v6l5 3 5-3v-6m0 0 5-3 5 3v6l-5 3-5-3M7 5l5 3 5-3m-5 3v6m-10 0 5 3 5-3m-5 3v6m5-9 5 3 5-3m-5 3v6"/>',
 car:'<path d="M3 12l2-6a2 2 0 0 1 2-1h10a2 2 0 0 1 2 1l2 6v6H3Zm1-1h16M6 18v2m12-2v2M6 14h2m8 0h2"/>',
 steps:'<path d="M2 19h5v-5h5V9h5V4h5M4 22h17"/>',
 layers:'<path d="m2 8 10-5 10 5-10 5Zm0 5 10 5 10-5M2 18l10 5 10-5"/>',
 waves:'<path d="M2 7q3-4 6 0t6 0 7 0M2 12q3-4 6 0t6 0 7 0M2 17q3-4 6 0t6 0 7 0"/>',
 rain:'<path d="M5 3v3m7-2v4m7-5v3M6 11v3m6-2v4m6-5v4M3 21h18"/>',
 clock:'<circle cx="12" cy="13" r="8"/><path d="M12 8v5l3 2M9 2h6"/>',
 ruler:'<path d="m3 16 13-13 5 5L8 21Zm10-10 2 2m-5 1 2 2m-5 1 2 2"/>',
 width:'<path d="M3 6h18M3 18h18M12 7v10m-3-7 3-3 3 3m-6 4 3 3 3-3"/>',
 reset:'<path d="M3 11a9 9 0 1 1 2 7m-2-7V4m0 7h7"/>',
 play:'<path d="m7 4 13 8-13 8Z" fill="currentColor" stroke="none"/>',
 pause:'<path d="M7 5h3v14H7zm7 0h3v14h-3z" fill="currentColor" stroke="none"/>',
 expand:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>',
 sliders:'<path d="M3 6h4m4 0h10M3 12h10m4 0h4M3 18h2m4 0h12"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="7" cy="18" r="2"/>',
 cross:'<path d="M9 3H4v5m11-5h5v5M4 16v5h5m6 0h5v-5M7 13l4-4 3 3 3-2"/>',
 down:'<path d="m7 10 5 5 5-5"/>', right:'<path d="m9 6 6 6-6 6"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.5"/>', menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',
 sources:'<path d="M4 4h4v16H4zm6 0h4v16h-4zm6 2 3-1 4 14-3 1z"/>',external:'<path d="M14 3h7v7m0-7L10 14M10 5H4v15h15v-6"/>',
 seed:'<path d="M4 20c1-7 3-11 9-14m-7 9C3 7 9 3 20 3c0 10-5 15-14 12Z"/>', point:'<path d="M2 19h20M5 14l4-4 4 2 5-6"/>',compare:'<path d="M3 20h18M5 17v-5m5 5V7m5 10V4m5 13v-9"/>',folder:'<path d="M3 6h7l2 2h9v12H3z"/>',bulb:'<path d="M9 17c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8Zm1 3h4"/>'
};
export function icon(name,size=18){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(paths[name]||'')+'</svg>';}
export const brand='<svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#147b6a"/><g fill="none" stroke="#e5fff4" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="m6 24 7-4 5 1 7-9 9 4M6 28l7-4 5 1 7-9 9 4M8 31l6-3 5 1 7-9 7 3M6 20l6-4 5 1 7-9 7 3"/></g></svg>';
