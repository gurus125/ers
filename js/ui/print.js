// A sheet of paper: opens the print dialogue of the browser with a page of its own.
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STYLE = 'body{font:13px Arial;margin:30px;color:#111}h1{font-size:20px;margin:0 0 6px}h2{font-size:15px;margin:20px 0 6px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4px 8px;text-align:left;vertical-align:top}li{margin:3px 0}.pb{page-break-after:always}.sg td{height:46px;width:33%}small{color:#444}.nb{page-break-inside:avoid}.bx{list-style:none;padding-left:4px}.ln{border-bottom:1px solid #999;height:22px}';
/** html has to be escaped already. */
export function printPage(ui, title, html) {
  const w = window.open('', '_blank'); if (!w) return ui.toast('Pop-up blocked: allow pop-ups to print', 'bad');
  w.document.write(`<title>${esc(title)}</title><style>${STYLE}</style>${html}`); w.document.close(); w.focus(); w.print(); return undefined;
}
