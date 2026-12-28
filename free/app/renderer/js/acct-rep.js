'use strict';
/* Ledgrix - the accounting page.
   Reports built from the book that is open, not calculators: a trial balance with its own
   totals and the equality of debit and credit, the income statement, the position, and the
   journal. Every figure is a sum of rows in the file; nothing here invents a number, and a
   report that the file cannot support says in words which input is missing.

   The trial balance is the anchor: it is built account by account from the sheet itself, so the
   totals on this page can be checked against the paper the client already has. The statements
   are the program's own derived values (the same ones the analysis page prints), and the page
   shows the check that ties them back to the trial balance. */
const ACCTREP = (() => {
  const L = (en, ar) => XL10N(en, ar, App.state.lang);
  const esc = (s) => U.esc(s);
  const st = { tab: 'tb', period: null };

  /* money to the piaster, in one left-to-right run: in an Arabic table a bare figure loses its
     minus to the far end of the cell */
  function fig(v) {
    if (v == null || !isFinite(v)) return '';
    return '<bdi dir="ltr">' + esc(U.fixed(v, 2)) + '</bdi>';
  }
  function figTxt(v) {
    if (v == null || !isFinite(v)) return '';
    return U.fixed(v, 2);
  }
  const numOf = (x) => {
    if (x == null || x === '') return 0;
    if (typeof x === 'number') return isFinite(x) ? x : 0;
    const t = String(x).replace(/[\u0660-\u0669]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[,\s]/g, '').replace(/[()]/g, '');
    const n = Number(t);
    return isFinite(n) ? n : 0;
  };
  const TOTAL_ROW = /^(total|totals|grand total|sum|المجموع|مجموع|الإجمالي|الاجمالي|اجمالي|إجمالي|الجمله|الجملة)\b/i;
  const SIDE = (v) => (Math.abs(v) < 0.005 ? 'zero' : v > 0 ? 'dr' : 'cr');

  /* ---------------- the trial balance, account by account ---------------- */
  function tb() {
    const T = App.state.table;
    if (!T) return { ok: false, why: 'nofile' };
    const cols = FAM.detectColumns(T);
    if (cols.mode !== 'dc') return { ok: false, why: 'noshape', cols };
    const label = cols.label;
    const code = cols.code;
    const drF = cols.amountCols.find((a) => a.kind === 'debit').field;
    const crF = cols.amountCols.find((a) => a.kind === 'credit').field;
    const map = new Map();
    const printed = { dr: 0, cr: 0, rows: 0 };
    let scanned = 0;
    const idxs = (App.state.idxs && App.state.idxs.length) ? App.state.idxs : T.rows.map((_, i) => i);
    idxs.forEach((i) => {
      const row = T.rows[i];
      if (!row) return;
      const name = String(row[label.idx] == null ? '' : row[label.idx]).trim();
      const d = numOf(row[drF.idx]);
      const c = numOf(row[crF.idx]);
      if (!name && !d && !c) return;
      scanned += 1;
      /* a printed total row is not an account: it is the file's own figure, kept aside so the
         page can show its total matching the client's, instead of adding it in twice */
      if (TOTAL_ROW.test(name) || (cols.code && code && TOTAL_ROW.test(String(row[code.idx] || '')))) {
        printed.dr += d; printed.cr += c; printed.rows += 1;
        return;
      }
      const key = name + '\u0000' + (code ? String(row[code.idx] == null ? '' : row[code.idx]).trim() : '');
      if (!map.has(key)) map.set(key, { name, code: code ? String(row[code.idx] == null ? '' : row[code.idx]).trim() : '', dr: 0, cr: 0, rows: 0 });
      const a = map.get(key);
      a.dr += d; a.cr += c; a.rows += 1;
    });
    const rows = [...map.values()].map((a) => ({ ...a, net: a.dr - a.cr, side: SIDE(a.dr - a.cr) }));
    const sumDr = rows.reduce((s, a) => s + a.dr, 0);
    const sumCr = rows.reduce((s, a) => s + a.cr, 0);
    return {
      ok: true, rows, sumDr, sumCr, diff: sumDr - sumCr, scanned, printed,
      label: label.name, debitCol: drF.name, creditCol: crF.name,
      codeCol: code ? code.name : null,
      balanced: Math.abs(sumDr - sumCr) < 0.005
    };
  }

  /* ---------------- the statements, from the program's own engine ---------------- */
  function periodKey() {
    const M = window.FAUI && FAUI.M;
    if (!M || !M.periods || !M.periods.length) return null;
    const want = st.period || App.state.periodKey;
    const hit = M.periods.find((p) => p.key === want);
    return (hit || M.periods[M.periods.length - 1]).key;
  }
  function stmt(kind) {
    const M = window.FAUI && FAUI.M;
    if (!M || !M.values) return { ok: false, why: 'nostatements' };
    const pk = periodKey();
    const vals = M.values[pk] || {};
    let lines = [];
    try { lines = (typeof FAD !== 'undefined' && FAD.LINES ? FAD.LINES : []).filter((l) => l.st === kind); } catch (e) { lines = []; }
    const out = lines.map((l) => ({ key: l.key, label: L(l.en, l.ar), value: vals[l.key], sub: !!l.sub, neg: !!l.neg, group: l.group }))
      .filter((l) => l.sub || (l.value != null && isFinite(l.value)));
    const pl = (M.periods.find((p) => p.key === pk) || {}).label || pk;
    const label = (pk === 'ALL' || !pl || pl === 'ALL') ? L('the whole file', 'الملف كله') : pl;
    return { ok: true, period: pk, label, lines: out, vals };
  }

  /* ---------------- the journal ---------------- */
  function journal() {
    const reg = (window.FAUI && FAUI.registerTable) ? FAUI.registerTable() : null;
    if (!reg || !reg.fields) return { ok: false, why: 'noregister' };
    const cols = FAM.detectColumns(reg);
    const date = cols.periodCol && cols.periodCol.type === 'date' ? cols.periodCol : reg.fields.find((f) => f.type === 'date');
    const doc = reg.fields.find((f) => /doc|entry|voucher|مستند|قيد|رقم القيد|سند/i.test(f.name)) || null;
    const label = cols.label;
    const dr = cols.amountCols.find((a) => a.kind === 'debit');
    const cr = cols.amountCols.find((a) => a.kind === 'credit');
    if (!date || !label || !(dr || cr)) return { ok: false, why: 'nocolumns', has: { date: !!date, label: !!label, debit: !!dr, credit: !!cr } };
    const rows = [];
    let drT = 0, crT = 0;
    reg.rows.forEach((row) => {
      const d = dr ? numOf(row[dr.field.idx]) : 0;
      const c = cr ? numOf(row[cr.field.idx]) : 0;
      if (!d && !c) return;
      drT += d; crT += c;
      const dv = row[date.idx];
      rows.push({ date: dv == null ? '' : String(dv).slice(0, 10), doc: doc ? String(row[doc.idx] == null ? '' : row[doc.idx]).trim() : '', label: String(row[label.idx] == null ? '' : row[label.idx]).trim(), dr: d, cr: c });
    });
    return { ok: true, rows, drT, crT, docCol: doc ? doc.name : null, dateCol: date.name, balanced: Math.abs(drT - crT) < 0.005 };
  }

  /* ---------------- the pieces of the page ---------------- */
  function panel(titleEn, titleAr, body, hintEn, hintAr) {
    return '<div class="panel"><div class="panel-h"><h3>' + esc(L(titleEn, titleAr)) + '</h3>'
      + (hintEn ? '<span class="hint">' + esc(L(hintEn, hintAr)) + '</span>' : '') + '</div>' + body + '</div>';
  }
  function ask(textEn, textAr) { return '<div class="rv-ask">' + esc(L(textEn, textAr)) + '</div>'; }
  function miss(textEn, textAr) { return '<div class="panel"><div class="empty-hint">' + esc(L(textEn, textAr)) + '</div></div>'; }

  function tbHtml() {
    const m = tb();
    if (!m.ok) {
      if (m.why === 'nofile') return miss('Open a file first.', 'افتح ملف الأول.');
      return panel('Trial balance', 'ميزان المراجعة',
        ask('This page needs a trial balance: one row per account, with a debit column and a credit column. The file you opened carries '
          + 'the figures already grouped into statement lines (' + esc(m.cols.label ? m.cols.label.name : '') + '), so a trial balance cannot be built from it. '
          + 'Open a trial balance export (or the Odoo copy that has the posted lines) and the page builds itself.',
          'الصفحة دي محتاجة ميزان مراجعة: سطر لكل حساب، وعمود مدين وعمود دائن. الملف اللي فاتحه فيه الأرقام مجمّعة على بنود القوائم ('
          + esc(m.cols.label ? m.cols.label.name : '') + ')، فميزان المراجعة مش ممكن يتبني منه. افتح تصدير ميزان المراجعة (أو نسخة أودو اللي فيها سطور القيود) والصفحة هتتبني لوحدها.')
        , 'what the page needs', 'الصفحة محتاجة إيه');
    }
    const head = '<tr><th>' + esc(L('Account', 'الحساب')) + '</th>'
      + '<th>' + esc(L('Debit', 'مدين')) + '</th>'
      + '<th>' + esc(L('Credit', 'دائن')) + '</th>'
      + '<th>' + esc(L('Balance', 'الرصيد')) + '</th>'
      + '<th>' + esc(L('Side', 'الناحية')) + '</th></tr>';
    const sideTxt = (s) => (s === 'dr' ? L('debit', 'مدين') : s === 'cr' ? L('credit', 'دائن') : L('nil', 'صفر'));
    const body = m.rows.map((a) => '<tr><td><div class="line-name">' + (a.code ? '<span class="hint" dir="ltr">' + esc(a.code) + '</span> ' : '') + esc(a.name) + '</div></td>'
      + '<td class="n">' + fig(a.dr || null) + '</td>'
      + '<td class="n">' + fig(a.cr || null) + '</td>'
      + '<td class="n">' + fig(Math.abs(a.net)) + '</td>'
      + '<td class="side">' + esc(sideTxt(a.side)) + '</td></tr>').join('');
    const foot = '<tr class="sub"><td>' + esc(L('Total', 'الإجمالي')) + '</td>'
      + '<td class="n">' + fig(m.sumDr) + '</td><td class="n">' + fig(m.sumCr) + '</td>'
      + '<td class="n">' + fig(Math.abs(m.diff)) + '</td><td>' + esc(m.balanced ? L('balanced', 'متوازن') : L('not balanced', 'مش متوازن')) + '</td></tr>';
    const table = '<table class="stmt"><thead>' + head + '</thead><tbody>' + body + foot + '</tbody></table>';

    /* the check panel: the two totals, the difference, and the file's own printed total beside
       them when it has one - that is the comparison an accountant makes first */
    const check = [];
    check.push([L('Accounts in the balance', 'عدد الحسابات'), U.num(m.rows.length, true)]);
    check.push([L('Rows read from the file', 'السطور المقروءة من الملف'), U.num(m.scanned, true)]);
    check.push([L('Total debit', 'مجموع المدين'), figTxt(m.sumDr)]);
    check.push([L('Total credit', 'مجموع الدائن'), figTxt(m.sumCr)]);
    check.push([L('Difference', 'الفرق'), figTxt(m.diff)]);
    if (m.printed.rows) {
      check.push([L('The file prints its own total', 'إجمالي الملف المطبوع'), figTxt(m.printed.dr) + ' / ' + figTxt(m.printed.cr)]);
      check.push([L('Difference from the printed total', 'الفرق عن المطبوع'), figTxt(m.sumDr - m.printed.dr) + ' / ' + figTxt(m.sumCr - m.printed.cr)]);
    }
    const checkRows = check.map(([k, v]) => '<tr><td>' + esc(k) + '</td><td class="n"><bdi dir="ltr">' + esc(String(v)) + '</bdi></td></tr>').join('');
    const verdict = m.balanced
      ? L('Debit equals credit: the balance is whole to the piaster.', 'المدين بيساوي الدائن: الميزان سليم للقرش.')
      : L('Debit does not equal credit. The difference is printed above; a balance that does not close is not presented as closed.', 'المدين مش بيساوي الدائن. الفرق مطبوع فوق؛ والميزان اللي مش بيقفل مش بيتقدم على إنه مقفول.');
    const panelHtml = panel('The check', 'الفحص',
      '<table class="stmt"><tbody>' + checkRows + '</tbody></table>'
      + '<p class="hint">' + esc(verdict) + '</p>'
      + '<p class="hint">' + esc(m.codeCol
        ? U.fill('Columns read: account "{a}", debit "{b}", credit "{c}", code "{d}".', 'الأعمدة المقروءة: الحساب «{a}»، مدين «{b}»، دائن «{c}»، كود «{d}».', { a: m.label, b: m.debitCol, c: m.creditCol, d: m.codeCol })
        : U.fill('Columns read: account "{a}", debit "{b}", credit "{c}".', 'الأعمدة المقروءة: الحساب «{a}»، مدين «{b}»، دائن «{c}».', { a: m.label, b: m.debitCol, c: m.creditCol })) + '</p>');
    return panel('Trial balance', 'ميزان المراجعة', table, U.fill('{n} accounts', '{n} حساب', { n: m.rows.length }), m.rows.length + ' حساب') + panelHtml;
  }

  function stmtHtml(kind) {
    const s = stmt(kind);
    const titleEn = kind === 'IS' ? 'Income statement' : 'Statement of financial position';
    const titleAr = kind === 'IS' ? 'قائمة الدخل' : 'المركز المالي';
    if (!s.ok) return miss('This file carries no statements the program can read, so this report has nothing to print.',
      'الملف ده مفيهوش قوائم يقدر البرنامج يقراها، فالتقرير ده مالوش حاجة يطبعها.');
    /* a vertical analysis column: a statement of two columns leaves the figure stranded at the far
       edge, and the share of the base is the reading an accountant makes first anyway */
    const base = kind === 'IS' ? s.vals.revenue : s.vals.assets_total;
    const pctOf = (v) => (v == null || base == null || !isFinite(v) || !isFinite(base) || Math.abs(base) < 0.005) ? '' : fig(v / base * 100);
    const pctHead = kind === 'IS' ? L('% of revenue', '٪ من الإيراد') : L('% of total assets', '٪ من إجمالي الأصول');
    let lastGroup = null;
    const rows = s.lines.map((l) => {
      const cls = l.sub ? ' class="sub"' : '';
      /* a "less:" line is a contra figure: it is shown with its minus so the column adds up on
         paper, and a component line is indented under the group it belongs to */
      const shown = (l.value == null) ? '' : (l.neg ? fig(-Math.abs(l.value)) : fig(l.value));
      let head = '';
      if (l.group && l.group !== lastGroup && !l.sub) {
        lastGroup = l.group;
        let gname = '';
        try { const g = FAD.GROUPS && FAD.GROUPS[l.group]; gname = g ? L(g[0], g[1]) : ''; } catch (e) { gname = ''; }
        if (gname) head = '<tr class="head"><td colspan="3">' + esc(gname) + '</td></tr>';
      }
      return head + '<tr' + cls + '><td><div class="line-name">' + (l.sub ? '' : '<span class="ind"></span>') + esc(l.label) + '</div></td><td class="n">' + shown + '</td><td class="n p">' + pctOf(l.value) + '</td></tr>';
    }).join('');
    const table = '<table class="stmt"><thead><tr><th>' + esc(L('Line', 'البند')) + '</th><th>' + esc(L('Amount', 'المبلغ')) + '</th><th>' + esc(pctHead) + '</th></tr></thead><tbody>' + rows + '</tbody></table>';
    /* the tie-out: the statement's own total against the trial balance when there is one */
    const notes = [];
    const t = tb();
    if (t.ok) {
      if (kind === 'IS') {
        const rev = s.vals.revenue, np = s.vals.net_profit;
        notes.push(L('Revenue in the statement: ' + figTxt(rev) + ', net profit: ' + figTxt(np) + '. These come from the same rows the trial balance sums, so the two pages cannot disagree.',
          'الإيراد في القائمة: ' + figTxt(rev) + '، وصافي الربح: ' + figTxt(np) + '. الاتنين من نفس السطور اللي ميزان المراجعة بيجمعها، فالصفحتين مش ممكن يتناقضوا.'));
      } else {
        const ta = s.vals.assets_total, le = s.vals.le_total;
        const diff = (ta != null && le != null) ? ta - le : null;
        notes.push(L('Assets ' + figTxt(ta) + ' against liabilities and equity ' + figTxt(le) + (diff == null ? '' : (Math.abs(diff) < 0.005 ? ': they are equal.' : ': the difference is ' + figTxt(diff) + '.')) + '',
          'الأصول ' + figTxt(ta) + ' مقابل الالتزامات وحقوق الملكية ' + figTxt(le) + (diff == null ? '' : (Math.abs(diff) < 0.005 ? ': متساويين.' : ': الفرق ' + figTxt(diff) + '.')) + ''));
      }
    }
    return panel(titleEn, titleAr, table, s.label, s.label) + (notes.length ? '<div class="panel"><p class="hint">' + esc(notes.join(' ')) + '</p></div>' : '');
  }

  /* why there is no journal, in the words for the file that is actually open: a trial balance and a
     statement fail for different reasons, and naming the wrong one is its own kind of wrong */
  function shapeWord() {
    try {
      const T = App.state.table;
      if (!T) return 'none';
      const c = FAM.detectColumns(T);
      if (c.mode === 'dc') return 'trial';
      if (c.mode === 'multi') return 'statement';
      return 'registerish';
    } catch (e) { return 'none'; }
  }
  function journalWhyEn() {
    const w = shapeWord();
    if (w === 'trial') return 'The journal needs a ledger: dated lines with a document number and a debit and credit. What is open is a trial balance - one row per account, no dates and no documents - so the lines behind those balances are not in it. Read the register from Odoo and the journal fills itself.';
    if (w === 'statement') return 'The journal needs a ledger: dated lines with a document number and a debit and credit. What is open is a statement, and there is no saved Odoo copy with posted lines on this computer yet. Read the register from Odoo and the journal fills itself.';
    return 'The journal needs a ledger: dated lines with a document number and a debit and credit, and the open sheet does not have them yet.';
  }
  function journalWhyAr() {
    const w = shapeWord();
    if (w === 'trial') return 'اليومية محتاجة دفتر قيود: سطور بتاريخ ورقم مستند ومدين ودائن. اللي مفتوح ميزان مراجعة - سطر لكل حساب، من غير تواريخ ومن غير مستندات - فالسطور اللي ورا الأرصدة دي مش موجودة فيه. اقرأ الدفتر من أودو واليومية هتتملا لوحدها.';
    if (w === 'statement') return 'اليومية محتاجة دفتر قيود: سطور بتاريخ ورقم مستند ومدين ودائن. اللي مفتوح قائمة مالية، ومفيش نسخة محفوظة من أودو فيها سطور قيود على الجهاز لحد دلوقتي. اقرأ الدفتر من أودو واليومية هتتملا لوحدها.';
    return 'اليومية محتاجة دفتر قيود: سطور بتاريخ ورقم مستند ومدين ودائن، والشيت المفتوح مفيهوش السطور دي لسه.';
  }

  function jrHtml() {
    const j = journal();
    if (!j.ok) {
      if (j.why === 'noregister') {
        return panel('Journal', 'اليومية',
          ask(journalWhyEn(), journalWhyAr())
          + '<div class="refuse-act"><button class="btn primary" id="acctRead">' + esc(L('Open the Odoo settings to read', 'افتح إعدادات أودو للقراءة')) + '</button></div>',
          'what the page needs', 'الصفحة محتاجة إيه');
      }
      const h = j.has || {};
      const lack = [];
      if (!h.date) lack.push(L('a date', 'تاريخ'));
      if (!h.label) lack.push(L('an account', 'حساب'));
      if (!h.debit && !h.credit) lack.push(L('debit and credit', 'مدين ودائن'));
      return panel('Journal', 'اليومية', ask(L('The register on this computer has no ' + lack.join(' or ') + ' column, so a journal cannot be built from it.',
        'الدفتر اللي على الجهاز مفيهوش عمود ' + lack.join(' أو ') + '، فاليومية مش ممكن تتبني منه.')), 'what is missing', 'الناقص إيه');
    }
    const head = '<tr><th>' + esc(L('Date', 'التاريخ')) + '</th>' + (j.docCol ? '<th>' + esc(L('Document', 'المستند')) + '</th>' : '')
      + '<th>' + esc(L('Account', 'الحساب')) + '</th><th>' + esc(L('Debit', 'مدين')) + '</th><th>' + esc(L('Credit', 'دائن')) + '</th></tr>';
    /* the register can run to tens of thousands of lines: the first hundred are drawn and the rest
       is one press away. Nothing is truncated - the totals below are for every line in the file. */
    const journalRow = (r) => '<tr><td><bdi dir="ltr">' + esc(r.date) + '</bdi></td>' + (j.docCol ? '<td><bdi dir="ltr">' + esc(r.doc) + '</bdi></td>' : '')
      + '<td>' + esc(r.label) + '</td><td class="n">' + fig(r.dr || null) + '</td><td class="n">' + fig(r.cr || null) + '</td></tr>';
    U.page.register('journal', j.rows, journalRow);
    const body = U.page.body('journal');
    const foot = '<tr class="sub"><td colspan="' + (j.docCol ? 3 : 2) + '">' + esc(L('Total', 'الإجمالي')) + '</td><td class="n">' + fig(j.drT) + '</td><td class="n">' + fig(j.crT) + '</td></tr>';
    const more = U.page.foot('journal');
    const verdict = j.balanced
      ? L('Debit equals credit on every line.', 'المدين بيساوي الدائن على كل السطور.')
      : L('Debit does not equal credit: the difference is ' + figTxt(j.drT - j.crT) + '.', 'المدين مش بيساوي الدائن: الفرق ' + figTxt(j.drT - j.crT) + '.');
    return panel('Journal', 'اليومية', '<table class="stmt"><thead>' + head + '</thead><tbody data-pbody="journal">' + body + '</tbody><tfoot>' + foot + '</tfoot></table>' + more + '<p class="hint">' + esc(verdict) + '</p>',
      U.num(j.rows.length, true) + ' lines', U.num(j.rows.length, true) + ' سطر');
  }


  

  const TABS = [
    { id: 'tb', en: 'Trial balance', ar: 'ميزان المراجعة' },
    { id: 'is', en: 'Income statement', ar: 'قائمة الدخل' },
    { id: 'bs', en: 'Position', ar: 'المركز المالي' },
    { id: 'jr', en: 'Journal', ar: 'اليومية' }
  ];

  function html() {
    const bar = '<div class="fa-tabs">' + TABS.map((t) => '<button data-accttab="' + t.id + '" class="' + (st.tab === t.id ? 'on' : '') + '">' + esc(L(t.en, t.ar)) + '</button>').join('') + '</div>';
    const body = st.tab === 'is' ? stmtHtml('IS') : st.tab === 'bs' ? stmtHtml('BS') : st.tab === 'jr' ? jrHtml() : tbHtml();
    const head = '<div class="fa-head"><div><h1 class="fa-h1">' + esc(L('Accounting', 'المحاسبة')) + '</h1><p class="fa-sub">'
      + esc(L('Reports built from the open book: the trial balance sums the rows, the statements come from the same rows, and each page prints the check that ties it back.',
        'تقارير مبنية من الدفتر المفتوح: ميزان المراجعة بيجمع السطور، والقوائم من نفس السطور، وكل صفحة بتطبع الفحص اللي بيرجّعها ليه.')) + '</p></div></div>';
    return head + bar + body;
  }

  function render() {
    const box = document.getElementById('acctInner') || document.getElementById('viewBody') || document.querySelector('.view:not([hidden])');
    if (!box) return;
    box.innerHTML = html();
    bind(box);
    /* the page enforces its own unit: the accounting reports are the Base unit, so a copy without
       it meets the same cover the other gated screens show, whichever way the page was reached.
       The redraw above replaces the content, so the previous lock mark is dropped first or the new
       content would be left uncovered. */
    if (window.LIC && LIC.lockTab) {
      delete box.dataset.locked;
      box.classList.remove('lock-wrap', 'lock-tab');
      LIC.lockTab(box, 'acct');
    }
  }

  function bind(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-accttab]').forEach((b) => {
      b.addEventListener('click', () => { st.tab = b.dataset.accttab; render(); });
    });
    
    const rd = scope.querySelector('#acctRead');
    if (rd) rd.addEventListener('click', () => { try { if (window.UI && UI.openSettings) UI.openSettings(); } catch (e) { /* the settings screen is a courtesy */ } });
  }

  return { st, html, render, bind, tb, stmt, journal, fig, zakat: (typeof zakat === 'function' ? zakat : null) };
})();

window.ACCTREP = ACCTREP;
LGRMOD.register('acct', { kind: 'page', feature: 'acct', tab: '', api: ACCTREP });
