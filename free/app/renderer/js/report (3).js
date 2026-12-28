'use strict';
/* Ledgrix - the written report.
   Prose is generated from the model: every paragraph and every recommendation
   names the figure that produced it, and a figure that is not in the file is
   said to be missing rather than replaced with an assumption. */
const REP = (() => {
  /* the written report follows the language chosen on the report page (the data's own
     language by default), not the program's interface language */
  const L = (en, ar) => (window.FAUI && (FAUI.RL || FAUI.L) ? (FAUI.RL || FAUI.L)(en, ar) : en);
  const N = (v) => (v == null || !isFinite(v) ? null : v);

  function pct(v, d) { return v == null || !isFinite(v) ? null : U.fixed(v === 0 ? 0 : v, d == null ? 1 : d) + '%'; }
  const z = (v) => (v === 0 ? 0 : v);          /* -0 prints as "-0", which reads like a mistake */
  /* the report is paper: amounts carry the currency sign (U+20C1 for the riyal), never the
     three-letter code - "SAR" printed 36 times across a Saudi report is the defect he found */
  /* a figure inside an Arabic sentence needs its own direction run: without it the minus of a negative
     number is laid at the end of the line and «-749» printed as «749-», while the same figure in a table
     below printed correctly. The sentence is escaped before it reaches the page, so this cannot be markup -
     it is the invisible isolate characters, which survive escaping and the PDF writer. */
  function money(v) {
    const s = v == null || !isFinite(v) ? null : (U.moneyMark || U.money)(z(v), true);
    return s == null ? null : '\u2066' + s + '\u2069';
  }
  function days(v) { return v == null || !isFinite(v) ? null : U.fixed(v, 0) + ' ' + L('days', (U.countAr ? U.countAr(v, 'يوم', 'أيام') : 'يوم')); }
  function x(v, d) { return v == null || !isFinite(v) ? null : U.fixed(v, d == null ? 2 : d) + '×'; }

  /* ---------- section 1: what the file contains ---------- */
  function contents(M) {
    const out = [];
    const inv = (M && M.inventory) || [];
    const used = inv.filter((x) => x.used && x.role !== 'notes');
    const notes = inv.filter((x) => x.role === 'notes');
    const left = inv.filter((x) => !x.used);
    const periods = (M.periods || []).map((p) => p.label).filter(Boolean);
    const roleAr = { is: 'قائمة الدخل', bs: 'الميزانية', eq: 'حركة حقوق الملكية', cf: 'التدفقات النقدية', notes: 'الملاحظات', unknown: 'ورقة غير مفهومة' };
    const roleEn = { is: 'income statement', bs: 'balance sheet', eq: 'equity movement', cf: 'cash flow statement', notes: 'notes', unknown: 'unrecognised sheet' };
    /* a file opened as one table has no sheets to count: saying "0 sheets" would be a sentence
       about the program, not about his file */
    const per = periods.length === 1 ? 'period' : 'periods';
    if (!inv.length) {
      /* the window the program reads is the last twenty-four periods; a file that holds more says so,
         because a report that opens by counting twenty-four periods in a thirty-six period file is
         telling the reader the file is something it is not */
      const total = (M && M.periodsTotal) ? M.periodsTotal : periods.length;
      const tail = total > periods.length;
      out.push(tail
        ? L(`The file holds ${total} periods and was read as one table over the last ${periods.length} (${periods.join(', ')}). Every figure below comes from that table.`,
          `الملف فيه ${total} ${(U.countAr ? U.countAr(total, 'فترة', 'فترات') : 'فترات')}، واتقرأ آخر ${periods.length} منها (${periods.join(' · ')}). كل رقم تحت جاي من الجدول ده.`)
        : L(`The file was read as one table over ${periods.length} ${per} (${periods.join(', ')}). Every figure below comes from that table.`,
          `الملف اتقرأ كجدول واحد على ${periods.length} ${(U.countAr ? U.countAr(periods.length, 'فترة', 'فترات') : 'فترات')} (${periods.join(' · ')}). كل رقم تحت جاي من الجدول ده.`));
    } else {
      out.push(L(
        `The workbook was read as one dataset: ${inv.length} sheets, ${periods.length} periods (${periods.join(', ')}). ${used.length} sheets fed the statements: ${used.map((u) => `${u.name} as the ${roleEn[u.role] || 'statement'}`).join(', ')}.`,
        `الملف اتقرأ كوحدة واحدة: ${inv.length} ${(U.countAr ? U.countAr(inv.length, 'ورقة', 'أوراق') : 'أوراق')} و${periods.length} ${(U.countAr ? U.countAr(periods.length, 'فترة', 'فترات') : 'فترات')} (${periods.join(' · ')}). ${used.length} ${(U.countAr ? U.countAr(used.length, 'ورقة', 'أوراق') : 'أوراق')} دخلت في القوائم: ${used.map((u) => `${u.name} كـ${roleAr[u.role] || 'قائمة'}`).join('، ')}.`
      ));
    }
    if (notes.length) {
      const nf = notes.reduce((s, n) => s + (n.noteFigures || 0), 0);
      out.push(L(
        `The notes sheet (${notes.map((n) => n.name).join(', ')}) was read as text: ${notes.reduce((s, n) => s + (n.noteLines || 0), 0)} lines, ${nf} of them stating a figure. Those figures are used where the statements leave a line out, and each one is attributed to the note.`,
        `ورقة الملاحظات (${notes.map((n) => n.name).join('، ')}) اتقرأت كنص: ${notes.reduce((s, n) => s + (n.noteLines || 0), 0)} سطر، منها ${nf} سطر بيذكر رقم. الأرقام دي بتستخدم لما القوائم تسيب بند ناقص، وكل رقم منسوب للملاحظة اللي قالته.`
      ));
    }
    /* the reason a sheet was left out is written once, in both languages, so the
       Arabic report never carries an English fragment */
    const WHY = {
      'empty': ['empty sheet', 'ورقة فاضية'],
      'cash flow statement': ['cash flow statement - listed, not used in the ratios', 'قائمة التدفقات النقدية - متسجلة، مش داخلة في النسب'],
      'no statement lines': ['no statement lines recognised', 'مفيش بنود قوائم اتعرفت فيها'],
      'equity movement sheet - the balance sheet already carries equity': ['equity movement sheet - the balance sheet already carries equity', 'ورقة حركة حقوق الملكية - الميزانية أصلًا فيها حقوق الملكية'],
      'read as notes': ['read as notes', 'اتقرأت كملاحظات']
    };
    if (left.length) {
      out.push(L(
        `Left out, and why: ${left.map((x) => `${x.name} (${(WHY[x.why] || [x.why || 'not understood'])[0]})`).join('; ')}. Nothing was dropped silently.`,
        `مستبعد: ${left.map((x) => `${x.name} (${(WHY[x.why] || [null, x.why || 'مش مفهومة'])[1]})`).join('؛ ')}. مفيش حاجة اتشالت من غير ما تتقال.`
      ));
    }
    const conf = (M.periodConflicts || []).length;
    out.push(L(
      conf ? `${conf} sheet(s) disagree on the periods, and that is reported rather than averaged over.` : 'The periods line up across every sheet, matched from the column headers rather than the column order.',
      conf ? `${conf} ورقة مختلفة في الفترات، وده متسجل مش متغطى عليه.` : 'الفترات متطابقة في كل الأوراق، واتطابقت من عناوين الأعمدة مش من ترتيبها.'
    ));
    return out;
  }

  /* ---------- section 2: what happened ---------- */
  function movements(M, R) {
    const out = [];
    if (!R) return out;
    const cur = R.cur || {};
    const prev = R.prev || {};
    const rv = (id) => { const r = R.ratios.find((x) => x.id === id); return r ? r.value : null; };
    const rp = (id) => { const r = R.ratios.find((x) => x.id === id); return r ? r.prev : null; };
    const g = (a, b) => (N(a) == null || N(b) == null || b === 0 ? null : ((a - b) / Math.abs(b)) * 100);
    const gRev = g(cur.rev, prev.rev), gNp = g(cur.np, prev.np), gTa = g(cur.ta, prev.ta);

    if (gRev != null) {
      out.push(L(
        `Revenue moved ${pct(gRev)} between the last two periods, from ${money(prev.rev)} to ${money(cur.rev)}${gNp != null ? `, and net profit moved ${pct(gNp)} to ${money(cur.np)}` : ''}.`,
        `الإيرادات اتحركت ${pct(gRev)} بين آخر فترتين، من ${money(prev.rev)} لـ ${money(cur.rev)}${gNp != null ? `، وصافي الربح اتحرك ${pct(gNp)} لـ ${money(cur.np)}` : ''}.`
      ));
    }
    const gm = rv('gross_margin'), gmp = rp('gross_margin');
    if (gm != null) {
      const flat = gmp != null && Math.abs(gm - gmp) < 0.05;
      out.push(L(
        `Gross margin is ${pct(gm)}${flat ? ', unchanged from a period earlier' : gmp != null ? ` against ${pct(gmp)} a period earlier` : ''}, on revenue of ${money(cur.rev)} and cost of sales of ${money(cur.cogs)}.`,
        `هامش الربح الإجمالي ${pct(gm)}${flat ? '، زي الفترة اللي قبلها بالظبط' : gmp != null ? ` مقابل ${pct(gmp)} الفترة اللي قبلها` : ''}، على إيرادات ${money(cur.rev)} وتكلفة مبيعات ${money(cur.cogs)}.`
      ));
    }
    const nm = rv('net_margin');
    if (nm != null) {
      const loss = (cur.np != null && cur.np < 0);
      out.push(L(`Net margin is ${pct(nm)}, which leaves ${money(cur.np == null ? null : Math.abs(cur.np))} of ${loss ? 'loss' : 'profit'}.`,
        `هامش صافي الربح ${pct(nm)}، اللي بيسيب ${money(cur.np == null ? null : Math.abs(cur.np))} ${loss ? 'خسارة' : 'ربح'}.`));
    }

    const cr = rv('current_ratio'), qr = rv('quick_ratio');
    if (cr != null) {
      out.push(L(
        `Liquidity: current assets of ${money(cur.ca)} against current liabilities of ${money(cur.cl)}, a current ratio of ${x(cr)}${qr != null ? ` and a quick ratio of ${x(qr)}` : ''}. Working capital is ${money(cur.wc)}.`,
        `السيولة: أصول متداولة ${money(cur.ca)} مقابل التزامات متداولة ${money(cur.cl)}، نسبة تداول ${x(cr)}${qr != null ? ` ونسبة سيولة سريعة ${x(qr)}` : ''}. رأس المال العامل ${money(cur.wc)}.`
      ));
    }
    const de = rv('debt_equity'), dr = rv('debt_ratio');
    if (de != null) {
      out.push(L(
        `Structure: total liabilities of ${money(cur.tl)} against equity of ${money(cur.teq)}, debt to equity ${x(de, 2)}${dr != null ? ` and liabilities at ${pct(dr)} of total assets` : ''}.`,
        `الهيكل المالي: التزامات ${money(cur.tl)} مقابل حقوق ملكية ${money(cur.teq)}، مديونية إلى حقوق الملكية ${x(de, 2)}${dr != null ? ` والالتزامات ${pct(dr)} من إجمالي الأصول` : ''}.`
      ));
    }
    const dso = rv('dso'), dio = rv('dio'), dpo = rv('dpo'), ccc = rv('ccc');
    if (dso != null || dio != null || ccc != null) {
      out.push(L(
        `Working capital cycle: ${days(dso)} of collection${dio != null ? `, ${days(dio)} of stock` : ''}${dpo != null ? ` and ${days(dpo)} of supplier credit` : ''}${ccc != null ? `, a cash cycle of ${days(ccc)}` : ''}.`,
        `دورة رأس المال العامل: ${days(dso)} تحصيل${dio != null ? `، ${days(dio)} مخزون` : ''}${dpo != null ? ` و${days(dpo)} سداد للموردين` : ''}${ccc != null ? `، دورة نقدية ${days(ccc)}` : ''}.`
      ));
    }
    const roe = rv('roe'), roa = rv('roa');
    if (roe != null) {
      out.push(L(
        `Returns: ${pct(roe)} on equity${roa != null ? ` and ${pct(roa)} on assets` : ''}${gTa != null ? `, on a balance sheet that ${gTa < 0 ? 'shrank' : 'grew'} ${pct(Math.abs(gTa))}` : ''}.`,
        `العوائد: ${pct(roe)} على حقوق الملكية${roa != null ? ` و${pct(roa)} على الأصول` : ''}${gTa != null ? `، على ميزانية ${gTa < 0 ? 'صغرت' : 'كبرت'} ${pct(Math.abs(gTa))}` : ''}.`
      ));
    }
    return out;
  }

  /* ---------- section 3: what improved, what got worse ---------- */
  function verdicts(M, R, findings) {
    const out = [];
    const periods = M?.periods || [];
    const hasPrior = periods.length > 1 && !!R?.prev;
    const prior = R?.prev || {}, current = R?.cur || {};
    const comparable = hasPrior && ['rev','np','ta','cogs','ar','inventory','ap','cash_total','total_debt','ebitda'].some(k => N(prior[k]) != null && N(current[k]) != null);
    const bad = findings.filter((f) => f.tone === 'watch' || f.tone === 'weak');
    const good = hasPrior ? findings.filter((f) => f.tone === 'good') : [];
    if (periods.length === 1) {
      out.push(L('The file has one period. It cannot show what improved or worsened without a comparable prior period.', 'الملف فيه فترة واحدة. من غير فترة سابقة قابلة للمقارنة، ما نقدرش نعرف إيه اتحسن أو اتراجع.'));
    } else if (!comparable) {
      out.push(L('The available periods do not have enough comparable figures to tell what improved or worsened.', 'الأرقام المتاحة في الفترات مش كفاية للمقارنة وتحديد إيه اتحسن أو اتراجع.'));
    }
    if (bad.length) {
      out.push(L('What needs attention:', 'اللي محتاج انتباه:'));
      for (const f of bad) out.push(L(f.en, f.ar));
    }
    if (good.length) {
      out.push(L('What moved in its favour:', 'اللي اتحرك في صالحها:'));
      for (const f of good) out.push(L(f.en, f.ar));
    }
    if (comparable && !bad.length && !good.length) out.push(L('No movement was flagged by the checks that could be run. That does not mean nothing changed.', 'الفحوصات اللي كان ممكن نعملها ما أشارتش لتحرك محتاج انتباه. ده مش معناه إن الأرقام ما اتغيرتش.'));
    return out;
  }

  /* ---------- section 4: recommendations, each tied to a figure ---------- */
  function recommendations(M, R, findings) {
    const out = [];
    if (!R) return out;
    const cur = R.cur || {}, prev = R.prev || {};
    const rv = (id) => { const r = R.ratios.find((x) => x.id === id); return r ? r.value : null; };
    const rp = (id) => { const r = R.ratios.find((x) => x.id === id); return r ? r.prev : null; };
    const add = (ar, en) => out.push({ ar, en });

    /* a loss is the recommendation, not a footnote: whatever else is true, the first line of the
       recommendations says what the loss is and what has to happen about it */
    if (cur.np != null && isFinite(cur.np) && cur.np < 0) {
      const loss = Math.abs(cur.np);
      const gm = rv('gross_margin');
      add(
        `أول وأهم توصية: الشركة خسرت ${money(loss)} في الفترة${gm != null ? `، وهامش الربح الإجمالي ${pct(gm)}` : ''}. قبل أي تحسين في النسب، لازم يتحدد سبب الخسارة: ${gm != null && gm < 0 ? 'التكلفة نفسها أكبر من الإيراد، فالمشكلة في التسعير أو التكلفة مش في المصروفات' : 'المصروفات والتكاليف التمويلية بتاكل الربح الإجمالي'}. المطلوب خطة مكتوبة على ٣ بنود: تخفيض التكلفة المباشرة، إيقاف المصروفات غير الضرورية، وإعادة تسعير الأصناف الخاسرة.`,
        `First and most important: the company lost ${money(loss)} in the period${gm != null ? `, at a gross margin of ${pct(gm)}` : ''}. Before any measure improves, the cause of the loss has to be named: ${gm != null && gm < 0 ? 'cost exceeds revenue, so the problem is pricing or cost, not overheads' : 'overheads and finance costs are eating the gross profit'}. A written plan on three lines: cut direct cost, stop non-essential spending, re-price the lines that lose money.`
      );
      if (cur.teq != null && cur.teq < 0) {
        add(
          `حقوق الملكية سالبة ${money(cur.teq)}: التزامات ${money(cur.tl)} أكبر من أصول ${money(cur.ta)}. الشركة في وضع يتطلب ضخ رأس مال أو إعادة هيكلة الالتزامات قبل أي حديث عن نمو، والموضوع بيتعرض على المحاسب القانوني.`,
          `Equity is negative at ${money(cur.teq)}: liabilities of ${money(cur.tl)} exceed assets of ${money(cur.ta)}. This needs new capital or a debt restructuring before any talk of growth, and it belongs in front of the statutory auditor.`
        );
      }
      add(
        `مفيش توزيعات ولا التزامات جديدة على الشركة في الوضع ده: النقدية ${money(cur.cash_total)} مقابل التزامات متداولة ${money(cur.cl)}. أي التزام جديد بيزود المخاطرة قبل ما يحل المشكلة.`,
        `No distributions and no new commitments in this position: cash of ${money(cur.cash_total)} against current liabilities of ${money(cur.cl)}. New debt adds risk before it fixes anything.`
      );
    }

    /* the days a recommendation takes off the cycle are his setting, not a silent assumption:
       the sentence prints the number he chose, and the arithmetic uses the same one */
    const rs = (App.state && App.state.report) || {};
    const dC = (isFinite(+rs.daysCollect) && +rs.daysCollect >= 0 && +rs.daysCollect <= 90) ? +rs.daysCollect : 5;
    const dS = (isFinite(+rs.daysStock) && +rs.daysStock >= 0 && +rs.daysStock <= 90) ? +rs.daysStock : 10;
    const convR = (window.FAUI && FAUI.convOf) ? FAUI.convOf() : { days: 365, flowFactor: 1 };
    const yearDays = convR.days;
    /* the day figures beside these sentences are annualised when the period is shorter than a year,
       so the money they free is worked out on the same annual flow: a month's revenue against a
       year of days printed 548 where a year of cost releases 6,572 */
    const ff = (convR.flowFactor > 1.0001) ? convR.flowFactor : 1;
    const annual = (v) => (v == null ? null : v * ff);
    const dso = rv('dso'), dsoP = rp('dso'), rev = cur.rev, revA = annual(cur.rev);
    if (dso != null && rev != null && (dsoP == null || dso >= dsoP) && dso > 30) {
      const release = (dC / yearDays) * revA;
      add(
        `تقصير فترة التحصيل: العملاء ${money(cur.ar)} بتستغرق ${days(dso)} تحصيل${dsoP != null ? ` مقابل ${days(dsoP)} قبلها` : ''}. تحصيل أسرع بـ${dC} أيام يحرر حوالي ${money(release)} نقدية${ff > 1 ? ` على إيرادات سنوية ${money(revA)}` : ` على إيرادات ${money(rev)}`}.`,
        `Shorten collection: ${money(cur.ar)} of receivables takes ${days(dso)} to collect${dsoP != null ? ` against ${days(dsoP)} before` : ''}. ${dC} days faster releases roughly ${money(release)} of cash${ff > 1 ? ` on annual revenue of ${money(revA)}` : ` on revenue of ${money(rev)}`}.`
      );
    }
    const dio = rv('dio'), cogs = cur.cogs, cogsA = annual(cur.cogs);
    if (dio != null && cogs != null && dio > 45) {
      const release = (dS / yearDays) * cogsA;
      add(
        `تخفيض المخزون: ${money(cur.inventory)} مخزون يعادل ${days(dio)} على ${ff > 1 ? 'تكلفة مبيعات سنوية' : 'تكلفة مبيعات'} ${money(cogsA)}. تقليل ${dS} أيام يحرر حوالي ${money(release)}.`,
        `Reduce stock: ${money(cur.inventory)} of inventory is ${days(dio)} on ${ff > 1 ? 'annual cost of sales of' : 'cost of sales of'} ${money(cogsA)}. ${dS} days less releases roughly ${money(release)}.`
      );
    }
    const cr = rv('current_ratio');
    if (cr != null && cr < 1.5) {
      add(
        `تقوية السيولة: نسبة التداول ${x(cr)} مع التزامات متداولة ${money(cur.cl)}. إعادة جدولة جزء من الالتزامات قصيرة الأجل إلى طويلة الأجل ترفع النسبة دون اقتراض جديد.`,
        `Strengthen liquidity: the current ratio is ${x(cr)} against current liabilities of ${money(cur.cl)}. Moving part of the short-term debt to long-term raises the ratio without new borrowing.`
      );
    }
    const nde = rv('net_debt_ebitda');
    if (nde != null && nde > 2.5) {
      const netDebt = (cur.total_debt != null && cur.cash_total != null) ? cur.total_debt - cur.cash_total : null;
      add(
        `خفض المديونية: صافي الدين ${x(nde)} من EBITDA، بإجمالي قروض ${money(cur.total_debt)} ونقدية ${money(cur.cash_total)}${netDebt != null ? ` أي صافي ${money(netDebt)}` : ''}. سداد جزء من صافي الدين من النقدية المتاحة يخفض النسبة قبل أي تمويل جديد.`,
        `Reduce leverage: net debt is ${x(nde)} of EBITDA, with ${money(cur.total_debt)} of debt and ${money(cur.cash_total)} of cash${netDebt != null ? `, a net ${money(netDebt)}` : ''}. Repaying part of it from available cash lowers the ratio before any new financing.`
      );
    }
    /* a recommendation is written only when the move is worth acting on, and the line that counts
       as material is the same one the findings use (one point of gross margin, five days of cash
       cycle). Without it a margin that slipped 0.02 of a point produced "review your pricing" */
    const MARGIN_PTS = 1, CYCLE_DAYS = 5;
    const gm = rv('gross_margin'), gmp = rp('gross_margin');
    if (gm != null && gmp != null && gm <= gmp - MARGIN_PTS) {
      add(
        `حماية الهامش: هامش الربح الإجمالي نزل من ${pct(gmp)} إلى ${pct(gm)} على تكلفة مبيعات ${money(cur.cogs)}. مراجعة التسعير أو موردي التكلفة قبل السنة القادمة.`,
        `Protect the margin: gross margin fell from ${pct(gmp)} to ${pct(gm)} on cost of sales of ${money(cur.cogs)}. Review pricing or input suppliers before next year.`
      );
    }
    const ccc = rv('ccc'), cccP = rp('ccc');
    if (ccc != null && cccP != null && ccc >= cccP + CYCLE_DAYS) {
      add(
        `تقصير الدورة النقدية: الدورة طالت من ${days(cccP)} إلى ${days(ccc)}. أسرع بند فيها هو ${dso != null && dio != null && (dso > dio) ? 'التحصيل' : 'المخزون'} وده أول مكان للتحرك.`,
        `Shorten the cash cycle: it lengthened from ${days(cccP)} to ${days(ccc)}. The largest part is ${dso != null && dio != null && (dso > dio) ? 'collection' : 'stock'}, which is where to start.`
      );
    }
    if (!out.length) {
      /* a sentence is only written about figures the file actually holds */
      const seen = [];
      if (rv('current_ratio') != null) seen.push([`نسبة التداول ${x(rv('current_ratio'))}`, `current ratio ${x(rv('current_ratio'))}`]);
      if (rv('gross_margin') != null) seen.push([`هامش إجمالي ${pct(rv('gross_margin'))}`, `gross margin ${pct(rv('gross_margin'))}`]);
      if (rv('debt_ratio') != null) seen.push([`التزامات ${pct(rv('debt_ratio'))} من الأصول`, `liabilities at ${pct(rv('debt_ratio'))} of assets`]);
      if (seen.length) {
        add(
          `مفيش مؤشر في الملف بيستدعي تحرك عاجل: ${seen.map((z) => z[0]).join('، ')}. التوصية متابعة نفس المستوى وإعادة التقييم على القوائم القادمة.`,
          `No measure in the file calls for immediate action: ${seen.map((z) => z[1]).join(', ')}. Hold the present position and reassess on the next statements.`
        );
      } else {
        add(
          'مفيش رقم في الملف يسمح بتوصية: البنود اللي بتتبني عليها النسب (الإيرادات، التكلفة، الأصول، الالتزامات، حقوق الملكية) مش موجودة فيه. أول خطوة إدخال القوائم، وبعدها التوصيات هتتكتب لوحدها.',
          'No figure in the file supports a recommendation: the lines the measures are built from (revenue, cost, assets, liabilities, equity) are not in it. The first step is the statements; the recommendations write themselves after that.'
        );
      }
    }
    return out;
  }

  /* ---------- the source block: what this report was built from ----------
     An Odoo read and an opened workbook are two different origins, and a report that describes
     the wrong one is not a formatting problem: it tells the reader about sheets and columns that
     never existed. So every sentence about the origin is built here, from the origin itself, and
     a workbook sentence can never appear in an Odoo report or the other way round. */
  function sourceLines(M) {
    const S_ = (typeof App !== 'undefined' && App.state) ? App.state : {};
    const t = S_.table || {};
    const od = t.odoo || null;
    const out = [];
    if (od) {
      const co = (od.company && (od.company.name || od.company)) || L('the company read from Odoo', 'الشركة المقروءة من أودو');
      const per = od.period && (od.period.from || od.period.to) ? `${od.period.from || '…'} → ${od.period.to || '…'}` : L('all posted entries', 'كل القيود المرحّلة');
      const when = od.fetchedAt ? String(od.fetchedAt).slice(0, 16).replace('T', ' ') : '—';
      const sm = od.summary || {};
      const snap = sm.snapshot || {};
      out.push(L(`Source: read from Odoo, not from a file. Company: ${co}. Odoo period: ${per}. Snapshot taken: ${when}.`,
        `المصدر: قراءة من أودو، مش من ملف. الشركة: ${co}. فترة أودو: ${per}. وقت اللقطة: ${when}.`));
      out.push(L(`The read is read-only: nothing was written back to Odoo. Entries read: ${sm.lines == null ? (U && U.nofig ? U.nofig() : 'مفيش رقم') : sm.lines}${snap.maxId ? `, up to entry number ${snap.maxId}` : ''}${snap.at ? `, snapshot at ${String(snap.at).slice(0, 16).replace('T', ' ')}` : ''}.`,
        `القراءة قراءة فقط: مفيش أي حاجة اتكتبت في أودو. عدد القيود المقروءة: ${sm.lines == null ? (U && U.nofig ? U.nofig() : 'مفيش رقم') : sm.lines}${snap.maxId ? `، لحد رقم القيد ${snap.maxId}` : ''}${snap.at ? `، واللقطة عند ${String(snap.at).slice(0, 16).replace('T', ' ')}` : ''}.`));
      if (sm.balanced === false) out.push(L('The trial balance read from Odoo does not balance; the figures below are shown as read.', 'ميزان المراجعة المقروء من أودو مش متوازن؛ الأرقام تحت معروضة زي ما اتقرأت.'));
      return out;
    }
    /* an opened workbook */
    const name = S_.fileName || L('the open file', 'الملف المفتوح');
    const inv = (M && M.inventory) || [];
    const used = inv.filter((x) => x.used && x.role !== 'notes');
    const periods = ((M && M.periods) || []).map((x) => x.label).filter(Boolean);
    const st = (M && M.stats) || {};
    out.push(L(`Source: the workbook "${name}". Periods in it: ${periods.join(' · ') || '—'}.`,
      `المصدر: ملف الإكسل «${name}». الفترات اللي فيه: ${periods.join(' · ') || '—'}.`));
    if (inv.length) {
      out.push(L(`Sheets read: ${used.length} of ${inv.length} — ${used.map((u) => u.name).join(', ') || '—'}.`,
        `الأوراق اللي اتقرأت: ${used.length} من ${inv.length} — ${used.map((u) => u.name).join('، ') || '—'}.`));
    }
    out.push(L(`Rows read: ${st.scanned == null ? (U && U.nofig ? U.nofig() : 'مفيش رقم') : st.scanned}, matched to an accounting line: ${st.matched == null ? (U && U.nofig ? U.nofig() : 'مفيش رقم') : st.matched}${st.unmapped ? `, not matched: ${st.unmapped}` : ''}. Columns were matched by their headings, not by their order.`,
      `الصفوف المقروءة: ${st.scanned == null ? (U && U.nofig ? U.nofig() : 'مفيش رقم') : st.scanned}، والمتطابقة مع بند محاسبي: ${st.matched == null ? (U && U.nofig ? U.nofig() : 'مفيش رقم') : st.matched}${st.unmapped ? `، وغير المتطابقة: ${st.unmapped}` : ''}. الأعمدة اتطابقت من عناوينها مش من ترتيبها.`));
    return out;
  }

  /* ---------- the tables: the figures themselves, with the period before and the change ---------- */
  const ROWS = {
    is: [
      ['rev', 'Revenue', 'الإيرادات'],
      ['cogs', 'Cost of sales', 'تكلفة المبيعات'],
      ['gp', 'Gross profit', 'إجمالي الربح', 1],
      ['admin', 'Administrative expenses', 'مصروفات إدارية'],
      ['selling', 'Selling expenses', 'مصروفات بيع'],
      ['dep_exp', 'Depreciation', 'الإهلاك'],
      ['other_exp', 'Other expenses', 'مصروفات أخرى'],
      ['opex', 'Total operating expenses', 'إجمالي المصروفات التشغيلية', 1],
      ['op', 'Operating income', 'الربح التشغيلي', 1],
      ['other_income', 'Other income, net', 'إيرادات أخرى بالصافي'],
      ['ebit', 'EBIT', 'الربح قبل الفوائد والزكاة والضريبة (EBIT)', 1],
      ['int_exp', 'Finance costs', 'تكاليف التمويل'],
      ['pretax', 'Profit before tax', 'الربح قبل الضريبة', 1],
      ['tax_exp', 'Tax', 'الضريبة'],
      ['np', 'Net profit', 'صافي الربح', 1]
    ],
    bs: [
      ['cash', 'Cash', 'النقدية'],
      ['ar', 'Receivables', 'العملاء'],
      ['inventory', 'Inventory', 'المخزون'],
      ['ca', 'Total current assets', 'إجمالي الأصول المتداولة', 1],
      ['netfa', 'Property and equipment, net', 'الأصول الثابتة بالصافي'],
      ['nca', 'Total non-current assets', 'إجمالي الأصول غير المتداولة', 1],
      ['ta', 'Total assets', 'إجمالي الأصول', 1],
      ['ap', 'Payables', 'الموردون'],
      ['st_debt', 'Short-term debt, including lease liabilities', 'قروض قصيرة الأجل، ومنها التزامات إيجار'],
      ['cl', 'Total current liabilities', 'إجمالي الالتزامات المتداولة', 1],
      ['lt_debt', 'Long-term debt, including lease liabilities', 'قروض طويلة الأجل، ومنها التزامات إيجار'],
      ['ncl', 'Total non-current liabilities', 'إجمالي الالتزامات غير المتداولة', 1],
      ['tl', 'Total liabilities', 'إجمالي الالتزامات', 1],
      ['capital', 'Share capital', 'رأس المال'],
      ['retained', 'Retained earnings', 'أرباح محتجزة'],
      ['teq', 'Total equity', 'إجمالي حقوق الملكية', 1]
    ]
  };

  function tableBlock(R, kind) {
    const cur = (R && R.cur) || {}, prev = (R && R.prev) || {};
    const hasPrev = !!(R && R.prev);
    const rows = [];
    for (const [k, en, ar, strong] of ROWS[kind]) {
      const v = cur[k], p = prev[k];
      if (v == null && p == null) continue;
      const chg = (v != null && p != null && p !== 0) ? ((v - p) / Math.abs(p)) * 100 : null;
      rows.push({ label: L(en, ar), v: v, p: p, chg: chg, strong: !!strong });
    }
    return {
      key: kind,
      title: kind === 'is' ? L('Income statement', 'قائمة الدخل') : L('Balance sheet', 'الميزانية العمومية'),
      cols: [L('Item', 'البند'), L('Current period', 'الفترة الحالية'), hasPrev ? L('Previous period', 'الفترة السابقة') : null, hasPrev ? L('Change', 'التغير') : null],
      rows: rows
    };
  }

  /* Horizontal analysis: the same lines read across the periods, one change column per period
     after the first, so a five-year file prints four change columns rather than one. The order is
     the order of the statements, group by group, so the reader walks the same path down both
     analyses; the size of a move is a fact about its line, not a reason to lift the line out of
     its group. The direction is a fact, not a verdict: a cost line going up is stated as up, and
     the verdict belongs to the ratio rules. */
  function horizontal(M, R) {
    const ps = ((M && M.periods) || []).map((p) => p.key);
    if (ps.length < 2) return null;
    const vals = (M && M.values) || {};
    const at = (k, i) => (vals[ps[i]] || {})[k];
    const chgOf = (series) => {
      const chg = [];
      for (let i = 1; i < series.length; i++) {
        const v = series[i], p = series[i - 1];
        /* a change from a base of zero has no percentage: the words say so where it happens,
           because the reader is looking at one cell, not at a note under a group */
        chg.push(v == null || p == null ? null : (p === 0 ? 'zero' : ((v - p) / Math.abs(p)) * 100));
      }
      return chg;
    };
    const rows = [];
    for (const g of VGROUPS) {
      const lines = [];
      for (const [k, en, ar, strong] of g.lines) {
        const series = ps.map((_, i) => at(k, i));
        if (!series.some((v) => v != null)) continue;
        lines.push({ label: L(en, ar), strong: !!strong, cells: chgOf(series),
          v: series[series.length - 1], p: series[series.length - 2] });
      }
      if (!lines.length) continue;
      rows.push({ group: L(g.label[0], g.label[1]), head: true });
      for (const r of lines) rows.push(r);
    }
    /* the cash-flow statement read the same way: its four totals, each against the movement
       before it. The first change column is empty for these lines because there is no earlier
       movement to compare against, and the note says it once rather than in every row. */
    const cfs = cfPairs(M);
    if (cfs.some((r) => r)) {
      const totals = [
        ['cfo', L('Net cash from operating activities', 'صافي النقد من الأنشطة التشغيلية')],
        ['cfi', L('Net cash from investing activities', 'صافي النقد من الأنشطة الاستثمارية')],
        ['cff', L('Net cash from financing activities', 'صافي النقد من الأنشطة التمويلية')],
        ['net', L('Net change in cash', 'صافي التغير في النقدية')]
      ];
      const made = [];
      for (const [k, lab2] of totals) {
        const series = [null].concat(cfs.map((r) => (r ? r[k] : null)));
        if (!series.some((v) => v != null)) continue;
        made.push({ label: lab2, strong: true, cells: chgOf(series), blank: [0],
          v: series[series.length - 1], p: series[series.length - 2] });
      }
      if (made.length) {
        rows.push({ group: L('Cash flow statement', 'قائمة التدفقات النقدية'), head: true });
        rows.push({ noteRow: true, note: L('The first change column is empty for these four totals: there is no earlier cash flow to compare them with.',
          'أول عمود تغيير فاضي للإجماليات الأربعة: مفيش تدفقات نقدية أقدم تتقارن بيها.') });
        for (const r of made) rows.push(r);
      }
    }
    if (!rows.length) return null;
    const periods = ((M && M.periods) || []);
    return {
      key: 'horizontal',
      title: L('Horizontal analysis: every line against the period before it',
        'التحليل الأفقي: كل بند مقابل الفترة اللي قبله'),
      cols: [L('Item', 'البند')].concat(periods.slice(1).map((p, i) => (p.label || p.key) + ' / ' + (periods[i].label || periods[i].key))),
      rows: rows
    };
  }

  function ratioBlock(R) {
    const list = (R && R.ratios) || [];
    const hasPrev = !!(R && R.prev);
    const rows = [];
    for (const r of list) {
      if (r.value == null && r.prev == null) continue;
      /* the four words, and only where a band exists: a measure with no published range carries
         no verdict rather than an invented one */
      const st = (typeof FAR !== 'undefined' && FAR.statusOf) ? FAR.statusOf(r, r.value, r.prev) : null;
      const WORDS = { good: L('Good', 'جيد'), ok: L('Normal', 'طبيعي'), watch: L('Risky', 'محفوف بالمخاطر'), weak: L('Dangerous', 'خطر') };
      /* a negative multiple (EBITDA below zero) and a money figure (working capital, net debt)
         have no band to be judged against: a verdict there is an accident of arithmetic, not a
         reading, and "-4.10× is good" is the kind of line that loses an accountant's trust */
      const bandable = (r.unit === '%' || r.unit === 'x' || r.unit === 'days') && (r.value == null || r.value >= 0);
      const word = (bandable && st && WORDS[st]) ? WORDS[st] : '';
      const unit = r.unit === '%' ? '%' : (r.unit === 'x' || r.unit === '×' ? '×' : (r.unit === 'days' ? L('days', 'يوم') : ''));
      /* -0 prints as "-0.0%", which reads like a mistake on a tax line: the sign is dropped from a
         zero before it is formatted */
      const nz = (v) => (v === 0 ? 0 : v);
      const fmt = (v) => (v == null || !isFinite(v) ? (U && U.nofig ? U.nofig() : 'مفيش رقم') : (r.unit === '%' ? U.fixed(nz(v), 1) + '%' : r.unit === 'days' ? U.fixed(nz(v), 0) + ' ' + L('days', (U.countAr ? U.countAr(nz(v), 'يوم', 'أيام') : 'يوم')) : (Math.abs(nz(v)) >= 1000 ? Math.round(nz(v)).toLocaleString('en-US') : U.fixed(nz(v), 2)) + (unit === '×' ? '×' : '')));
      rows.push({ label: L(r.en, r.ar), v: fmt(r.value), p: hasPrev ? fmt(r.prev) : null, chg: (r.value != null && r.prev != null && r.prev !== 0) ? ((r.value - r.prev) / Math.abs(r.prev)) * 100 : null, word: word });
    }
    return {
      key: 'ratios',
      title: L('The measures, with the verdict', 'النسب مع التقييم'),
      cols: [L('Measure', 'النسبة'), L('Current period', 'الفترة الحالية'), hasPrev ? L('Previous period', 'الفترة السابقة') : null, L('Verdict', 'التقييم')],
      rows: rows,
      /* a dash in the verdict column is a real answer - there is no published range to judge that
         measure against - and a column of dashes with no word of explanation reads like a page that
         gave up. One line under the table says what the dash means. */
      note: L('A dash in the verdict column means the measure has no published range to be judged against, so no grade is given.', 'الشرطة في عمود التقييم معناها إن النسبة دي ملهاش نطاق منشور تتحكم عليه، فمفيش تقدير.')
    };
  }

  /* ---------- the definitions: how each measure is worked out, and the band behind its grade ----
     The audit's finding was fair: the page printed "Normal", "Good" and "Risky" beside figures and
     never said what the figure was, how it was computed, or where the bands came from. Everything
     here is read from the same registry the verdicts come from, so the page cannot drift from the
     rule it is judging by. A measure with no band says there is none. */

  /* ---------- the zakat page ----------
     The same base the accounting screen builds, printed: every line names the statement it came from,
     a line the file does not carry says so instead of printing a zero, and the rate is worked out
     from the length of the year being reported rather than written into the page as a constant. */
  

  function definitionsBlock(R) {
    /* the registry itself, not the computed list: the computed entries are what the screen carries
       and they do not all keep the formula, while the registry is the single source of both the
       formula and the band the verdict came from */
    const computed = {};
    for (const c of ((R && R.ratios) || [])) computed[c.id] = c;
    const reg = (typeof FAR !== 'undefined' && FAR.RATIOS) ? FAR.RATIOS : [];
    const list = reg.map((r) => {
      const c = computed[r.id] || {};
      return { id: r.id, en: r.en, ar: r.ar, unit: r.unit, dir: r.dir, bands: r.bands, bandSrc: r.bandSrc,
        formula: (typeof FAR !== 'undefined' && FAR.formulaFor) ? FAR.formulaFor(r) : r.formula,
        value: c.value == null ? null : c.value, prev: c.prev == null ? null : c.prev };
    });
    const W = { good: L('Good', 'جيد'), ok: L('Normal', 'طبيعي'), watch: L('Risky', 'محفوف بالمخاطر'), weak: L('Dangerous', 'خطر') };
    const unitOf = (r) => (r.unit === '%' ? '%' : (r.unit === 'x' || r.unit === '×') ? '×' : r.unit === 'days' ? L('days', 'يوم') : '');
    const fmt = (r, v) => (r.unit === 'days' ? U.fixed(v, 0) + ' ' + unitOf(r) : r.unit === '%' ? U.fixed(v, 1) + '%' : U.fixed(v, 2) + unitOf(r));
    const rows = [];
    for (const r of list) {
      if (r.value == null && r.prev == null) continue;
      let band = '';
      /* a band with an open end (working capital, net debt) carries an unbounded limit, and printing
         it put "1,000,000,000,000,000.00" on the page as the top of a range. A band that is not a
         finite number is not a published range: the row says so instead */
      const bandOk = !!(r.bands && r.bands.length && r.bands.every((x) => Array.isArray(x) && isFinite(x[0])));
      /* a money-valued measure has no published range: its band is a sign test, and printing it as
         numbers put "-1,000,000,000,000,000.00" on the page as the bottom of a range */
      if (r.bandSrc === 'definition' && !/^(%|x|×|days)$/.test(String(r.unit || ''))) {
        band = L('positive is good, negative is dangerous', 'موجب يبقى جيد، وسالب يبقى خطر');
      } else if (bandOk) {
        const b = r.bands;
        const parts = [];
        for (let i = 0; i < b.length; i++) {
          const lim = b[i][0], s = b[i][1], prevLim = i > 0 ? b[i - 1][0] : null;
          /* the last band of a bounded scale is written with a sentinel limit (1e9) because a band
             needs a number to compare against. Printed as a number it read "خطر 4.00x - 1,000,000,000x":
             the last band has no top, so it is said in words */
          if (Math.abs(lim) >= 1e8) {
            parts.push(prevLim == null ? W[s] : `${W[s]} ${r.dir === 'down' ? L('above', 'فوق') : L('below', 'تحت')} ${fmt(r, prevLim)}`);
            continue;
          }
          if (r.dir === 'down') {
            parts.push(i === 0 ? `${W[s]} ≤ ${fmt(r, lim)}` : `${W[s]} ${fmt(r, prevLim)} – ${fmt(r, lim)}`);
          } else {
            parts.push(i === 0 ? `${W[s]} ≥ ${fmt(r, lim)}` : `${W[s]} ${fmt(r, lim)} – ${fmt(r, prevLim)}`);
          }
        }
        band = parts.join(' · ');
        if (r.bandSrc === 'definition') band += ' · ' + L('a sign test, not a published range', 'اختبار إشارة، مش نطاق منشور');
      } else {
        band = L('no published band', 'مفيش نطاق منشور');
      }
      rows.push({ label: L(r.en, r.ar), cells: [L(r.formula.en, r.formula.ar), band] });
    }
    if (!rows.length) return null;
    return {
      key: 'definitions',
      title: L('How each measure is worked out, and the band behind its grade', 'كل نسبة بتتحسب إزاي، والنطاق اللي ورا التقييم'),
      note: L('The bands are the working ranges the program judges by. Where a measure has no published range it is judged on direction only, and the page says so rather than inventing a grade.',
        'النطاقات دي هي الحدود اللي البرنامج بيحكم بيها. وأي نسبة ملهاش نطاق منشور بتتقيّم على اتجاه الحركة بس، والصفحة بتقول كده بدل ما تخترع تقييم.'),
      /* three text columns: without this the renderer treats every column after the first as a
         figure column and prints "no figure" in place of the formula and the band */
      num: [false, false, false],
      cols: [L('Measure', 'النسبة'), L('How it is computed', 'بتتحسب إزاي'), L('The band behind the grade', 'النطاق اللي ورا التقييم')],
      rows: rows
    };
  }

  /* ---------- the basis: what the reader needs to know about the figures themselves ---------- */
  function basisLines(M, R) {
    const st = (M && M.stats) || {};
    const out = [];
    if (st.coverage != null && isFinite(st.coverage)) {
      out.push(L(`${Math.round(st.coverage * 100)}% of the money in the source was matched to an accounting line (${st.matched || 0} of ${st.scanned || 0} rows). The figures use what was read; nothing was estimated.`,
        `${Math.round(st.coverage * 100)}% من فلوس المصدر اتطابقت مع بند محاسبي (${st.matched || 0} من ${st.scanned || 0} صف). الأرقام مبنية على اللي اتقرأ؛ مفيش حاجة اتقدّرت.`));
    }
    const ref = (M && M.refused) || null;
    if (ref && ref.length) out.push(L(`Refused, and why: ${ref.join('; ')}.`, `مرفوض ولية: ${ref.join('؛ ')}.`));
    const cur = (R && R.cur) || {};
    const missing = [];
    if (cur.ar == null) missing.push(L('receivables', 'العملاء'));
    if (cur.inventory == null) missing.push(L('inventory', 'المخزون'));
    if (cur.ap == null) missing.push(L('payables', 'الموردون'));
    if (cur.int_exp == null) missing.push(L('finance costs', 'تكاليف التمويل'));
    if (missing.length) out.push(L(`Not in the source, so not calculated: ${missing.join(', ')}. A missing line is left out, never shown as zero.`,
      `مش موجود في المصدر، فمش محسوب: ${missing.join('، ')}. البند الناقص بيتسيب ناقص، مش بيظهر صفر.`));
    /* a one-period file has no opening balance, so the averaged figures are the closing balance:
       they print, and the report says which balance they used, in the same words as the screen */
    const nClose = ((R && R.ratios) || []).filter((r) => r.closingOnly).length;
    if (nClose) out.push(L(`${nClose} turnover and return figures are computed on the closing balance only: this file carries one period, so there is no opening balance to average with.`,
      `${nClose} نسبة دوران وعائد محسوبة على رصيد الإقفال فقط: الملف فيه فترة واحدة، فمفيش رصيد أول الفترة يتوسط معاه.`));
    out.push(L(`Figures are in the source currency, rounded to the nearest unit in the tables and to one decimal in the percentages.`,
      `الأرقام بعملة المصدر، مقرّبة لأقرب وحدة في الجداول ولخانة عشرية واحدة في النسب.`));
    return out;
  }

  /* ---------- the executive summary: the page a manager reads if he reads one page ---------- */
  function execSummary(R, findings) {
    const cur = (R && R.cur) || {};
    const rv = (id) => { const r = ((R && R.ratios) || []).find((x) => x.id === id); return r ? r.value : null; };
    const loss = (cur.np != null && cur.np < 0);
    const line = loss
      ? L(`The period ends at a loss of ${money(Math.abs(cur.np))} on revenue of ${money(cur.rev)}. Every other figure below is read in that light.`,
        `الفترة انتهت بخسارة ${money(Math.abs(cur.np))} على إيرادات ${money(cur.rev)}. كل رقم تحت بيتقرأ في ضوء ده.`)
      : L(`The period ends at a profit of ${money(cur.np)} on revenue of ${money(cur.rev)}.`,
        `الفترة انتهت بربح ${money(cur.np)} على إيرادات ${money(cur.rev)}.`);
    const worst = (findings || []).find((f) => f.tone === 'weak') || (findings || []).find((f) => f.tone === 'watch');
    return {
      line: line,
      second: worst ? L(worst.en, worst.ar) : '',
      figures: [
        [L('Revenue', 'الإيرادات'), money(cur.rev)],
        [L('Gross profit', 'إجمالي الربح'), money(cur.gp)],
        [L('Net profit', 'صافي الربح'), money(cur.np)],
        [L('Total assets', 'إجمالي الأصول'), money(cur.ta)],
        [L('Equity', 'حقوق الملكية'), money(cur.teq)],
        [L('Cash', 'النقدية'), money(cur.cash_total)],
        [L('Net margin', 'هامش صافي الربح'), pct(rv('net_margin'))],
        [L('Return on equity', 'العائد على حقوق الملكية'), pct(rv('roe'))],
        [L('Current ratio', 'نسبة التداول'), x(rv('current_ratio'))],
        [L('Liabilities to assets', 'الالتزامات إلى الأصول'), pct(rv('debt_ratio'))]
      ].filter((r) => r[1] != null)
    };
  }

  /* ---------- vertical analysis: every line of the statements as a share of its own base ----------
     The order is the order a reader reads the statements in (IAS 1): the income statement from
     revenue down to net profit, then the balance sheet from the non-current assets through to
     equity. Every group closes with its own total, and the base each line is measured against is
     printed beside it - revenue for the income statement, total assets for the balance sheet.
     The columns are the file's own periods, so a five-year file prints five columns rather than
     the latest and the one before it. */
  const VGROUPS = [
    { key: 'is', base: ['rev', 'revenue', 'الإيرادات'], label: ['Income statement', 'قائمة الدخل'], lines: [
      ['rev', 'Revenue', 'الإيرادات', 0], ['cogs', 'Cost of sales', 'تكلفة المبيعات', 0],
      ['gp', 'Gross profit', 'إجمالي الربح', 1],
      ['admin', 'General and administrative expenses', 'مصروفات إدارية وعمومية', 0],
      ['selling', 'Selling and marketing expenses', 'مصروفات بيع وتسويق', 0],
      ['dep_exp', 'Depreciation and amortisation', 'الإهلاك والإطفاء', 0],
      ['other_exp', 'Other operating expenses', 'مصروفات تشغيلية أخرى', 0],
      ['opex', 'Total operating expenses', 'إجمالي المصروفات التشغيلية', 1],
      ['op', 'Operating income', 'الربح التشغيلي', 1],
      ['other_income', 'Other income, net', 'إيرادات أخرى بالصافي', 0],
      ['ebit', 'EBIT', 'الربح قبل الفوائد والزكاة والضريبة (EBIT)', 1],
      ['int_exp', 'Finance costs', 'تكاليف التمويل', 0],
      ['pretax', 'Profit before tax', 'الربح قبل الضريبة', 1],
      ['tax_exp', 'Income tax', 'ضريبة الدخل', 0],
      ['np', 'Net profit', 'صافي الربح', 1]
    ] },
    { key: 'bs', base: ['ta', 'total assets', 'إجمالي الأصول'], label: ['Balance sheet', 'الميزانية العمومية'], lines: [
      ['ppe_net', 'Property and equipment, net', 'الأصول الثابتة بالصافي', 0],
      ['intangibles', 'Intangible assets', 'أصول غير ملموسة', 0],
      ['lt_inv', 'Long-term investments', 'استثمارات طويلة الأجل', 0],
      ['other_nca', 'Other non-current assets', 'أصول غير متداولة أخرى', 0],
      ['nca', 'Total non-current assets', 'إجمالي الأصول غير المتداولة', 1],
      ['inventory', 'Inventory', 'المخزون', 0],
      ['ar', 'Receivables', 'العملاء', 0],
      ['cash', 'Cash and cash equivalents', 'النقدية وما يعادلها', 0],
      ['prepaid', 'Prepayments and other current assets', 'مصروفات مقدمة وأصول متداولة أخرى', 0],
      ['other_ca', 'Other current assets', 'أصول متداولة أخرى', 0],
      ['ca', 'Total current assets', 'إجمالي الأصول المتداولة', 1],
      ['ta', 'Total assets', 'إجمالي الأصول', 1],
      ['ap', 'Accounts payable', 'الدائنون', 0],
      ['st_debt', 'Short-term debt, including lease liabilities', 'قروض قصيرة الأجل، ومنها التزامات إيجار', 0],
      ['accrued', 'Accrued expenses', 'مصروفات مستحقة', 0],
      ['tax_pay', 'Tax and zakat payable', 'ضرائب وزكاة مستحقة', 0],
      ['deferred_rev', 'Deferred revenue', 'إيرادات مقدمة', 0],
      ['other_cl', 'Other current liabilities', 'التزامات متداولة أخرى', 0],
      ['cl', 'Total current liabilities', 'إجمالي الالتزامات المتداولة', 1],
      ['lt_debt', 'Long-term debt, including lease liabilities', 'قروض طويلة الأجل، ومنها التزامات إيجار', 0],
      ['other_ncl', 'Other non-current liabilities', 'التزامات غير متداولة أخرى', 0],
      ['ncl', 'Total non-current liabilities', 'إجمالي الالتزامات غير المتداولة', 1],
      ['tl', 'Total liabilities', 'إجمالي الالتزامات', 1],
      ['capital', 'Share capital', 'رأس المال', 0],
      ['reserves', 'Reserves', 'الاحتياطيات', 0],
      ['retained', 'Retained earnings', 'الأرباح المحتجزة', 0],
      ['teq', 'Total equity', 'إجمالي حقوق الملكية', 1],
      ['le_total', 'Total liabilities and equity', 'إجمالي الالتزامات وحقوق الملكية', 1]
    ] }
  ];

  /* The cash-flow statement is built the indirect way from two balance sheets, so it exists per
     period pair rather than per period. Each movement is put in the column of the period it
     belongs to, and the first period has no column because there is nothing before it. */
  function cfPairs(M) {
    const ps = ((M && M.periods) || []).map((p) => p.key);
    const vals = (M && M.values) || {};
    const out = [];
    for (let i = 1; i < ps.length; i++) {
      let r = null;
      try {
        r = (typeof CALC !== 'undefined' && CALC.indirectCashFlow)
          ? CALC.indirectCashFlow(vals[ps[i - 1]] || {}, vals[ps[i]] || {}) : null;
      } catch (e) { r = null; }
      out.push((r && r.ok) ? r : null);
    }
    return out;
  }
  function cfLabel(k) {
    if (k === 'net_profit') return L('Net profit', 'صافي الربح');
    if (k === 'dep_exp') return L('Add back: depreciation', 'يضاف: الإهلاك');
    if (k === 'distributions') return L('Distributions to owners', 'توزيعات للملاك');
    const l = (typeof FACTS !== 'undefined' && FACTS.labelOf) ? FACTS.labelOf(k) : null;
    if (!l) return k;
    /* every other line here is a movement between two balance sheets, not a balance: a row
       reading "Inventory 0.8%" would say inventory is 0.8% of revenue, which is a different
       statement from the one being printed */
    const en = /^[A-Z][a-z]/.test(l.en) ? l.en.charAt(0).toLowerCase() + l.en.slice(1) : l.en;
    return L('Change in ' + en, 'التغير في ' + l.ar);
  }

  function vertical(M, R) {
    const ps = ((M && M.periods) || []).map((p) => p.key);
    const vals = (M && M.values) || {};
    const rowOf = (k, i) => { const v = vals[ps[i]] || {}; return v[k]; };
    const p100 = (a, b) => (a == null || b == null || b === 0 ? null : (a / b) * 100);
    const rows = [];
    for (const g of VGROUPS) {
      const bk = g.base[0], ben = g.base[1], bar = g.base[2];
      /* a base of zero in a period is not a 0% column: the share does not exist, and printing one
         would say the line is nothing rather than that it cannot be measured */
      const cells = g.lines.map((l) => ({ k: l[0], en: l[1], ar: l[2], strong: l[3],
        vs: ps.map((_, i) => p100(rowOf(l[0], i), rowOf(bk, i))) }));
      if (!cells.some((c) => c.vs.some((v) => v != null))) continue;
      /* the base is said once, on the heading of the block: a column repeating the same words in
         every row only made the table twice as tall and said nothing new */
      rows.push({ group: L(g.label[0], g.label[1]) + ' · ' + L('% of ' + ben, '% من ' + bar), head: true });
      for (const c of cells) {
        if (!c.vs.some((v) => v != null)) continue;
        rows.push({ label: L(c.en, c.ar), strong: !!c.strong,
          cells: c.vs, v: c.vs[c.vs.length - 1], p: c.vs.length > 1 ? c.vs[c.vs.length - 2] : null });
      }
    }
    /* the cash-flow statement: every line as a share of revenue in the period it belongs to, then
       the three section totals and the net change */
    const cfs = cfPairs(M);
    if (cfs.some((r) => r)) {
      const ps2 = ((M && M.periods) || []).map((p) => p.key);
      const revOf = (i) => (vals[ps2[i]] || {}).rev;
      const secs = ['operating', 'investing', 'financing'];
      const seen = Object.create(null);
      const cfRows = [];
      for (const sec of secs) {
        for (const r of cfs) {
          if (!r) continue;
          for (const ln of (r.lines[sec] || [])) {
            if (seen[sec + '|' + ln.key]) continue;
            seen[sec + '|' + ln.key] = 1;
            cfRows.push({ sec: sec, key: ln.key });
          }
        }
      }
      const cellsOf = (pick) => [null].concat(cfs.map((r, i) => (r ? pick(r, i) : null)));
      if (cfRows.length) {
        const p0 = ((M && M.periods) || [])[0] || {};
        const fl = p0.label || p0.key || '';
        rows.push({ group: L('Cash flow statement', 'قائمة التدفقات النقدية') + ' · ' + L('% of revenue', '% من الإيرادات'), head: true });
        rows.push({ noteRow: true, note: L('No cash flow for ' + fl + ': the statement is built from two balance sheets, so that column is empty.',
          'مفيش قائمة تدفقات لسنة ' + fl + ': القائمة بتتبني من ميزانيتين، فالعمود ده فاضي.') });
        for (const x of cfRows) {
          const vs = cellsOf((r, i) => {
            const ln = (r.lines[x.sec] || []).find((y) => y.key === x.key);
            const rev = revOf(i + 1);
            return (ln && rev) ? (ln.value / rev) * 100 : null;
          });
          if (!vs.some((v) => v != null)) continue;
          rows.push({ label: cfLabel(x.key), blank: [0],
            cells: vs, v: vs[vs.length - 1], p: vs.length > 1 ? vs[vs.length - 2] : null });
        }
        const totals = [
          ['cfo', L('Net cash from operating activities', 'صافي النقد من الأنشطة التشغيلية')],
          ['cfi', L('Net cash from investing activities', 'صافي النقد من الأنشطة الاستثمارية')],
          ['cff', L('Net cash from financing activities', 'صافي النقد من الأنشطة التمويلية')],
          ['net', L('Net change in cash', 'صافي التغير في النقدية')]
        ];
        for (const [k, lab2] of totals) {
          const vs = cellsOf((r, i) => { const rev = revOf(i + 1); return rev ? (r[k] / rev) * 100 : null; });
          if (!vs.some((v) => v != null)) continue;
          rows.push({ label: lab2, strong: true, blank: [0],
            cells: vs, v: vs[vs.length - 1], p: vs.length > 1 ? vs[vs.length - 2] : null });
        }
      }
    }
    if (!rows.length) return null;
    return {
      key: 'vertical',
      title: L('Vertical analysis: every line of the statements against its own base',
        'التحليل الرأسي: كل بند في القوائم على أساسه'),
      cols: [L('Item', 'البند')].concat(((M && M.periods) || []).map((p) => p.label || p.key)),
      rows: rows
    };
  }

  /* ---------- the pictures ----------
     Drawn as SVG from the model's own figures, not as a canvas: the report is printed from a hidden
     page where a canvas has nothing to draw itself with, and vector art stays sharp at any size and
     can be measured in a test the way a number can. Two charts a reader asks for first: what the
     revenue did against the margin, and where the money went. */
  const fmtK = (v) => {
    if (v == null || !isFinite(v)) return (U && U.nofig ? U.nofig() : 'مفيش رقم');
    const a = Math.abs(v);
    const sign = v < 0 ? '-' : '';
    if (a >= 1e6) return sign + U.fixed(a / 1e6, 1) + 'M';
    if (a >= 1e3) return sign + U.fixed(a / 1e3, 0) + 'K';
    return sign + U.fixed(a, 0);
  };

  /* ---------- EBITDA, built line by line ----------
     Not a figure dropped into the report: the operating profit, the depreciation added back to it,
     and the total, each on its own line so a reader can follow it. Where the file carries no
     depreciation as its own line the add-back row is not printed empty - the note says so in words
     and the total is the operating profit itself. */
  function ebitdaBuild(M, R) {
    const ps = ((M && M.periods) || []);
    const vals = (M && M.values) || {};
    if (!ps.length) return null;
    const ser = (k) => ps.map((p) => (vals[p.key] || {})[k]);
    const ebit = ser('ebit'), eb = ser('ebitda');
    if (!ebit.some((v) => v != null && isFinite(v))) return null;
    if (!eb.some((v) => v != null && isFinite(v))) return null;
    const src = ser('ebitda_source');
    const fromCf = src.some((x) => x === 'cf') && !src.some((x) => x === 'is');
    const dep = fromCf ? ser('dep_cf') : ser('dep_exp');
    const hasDep = dep.some((v) => v != null && isFinite(v) && v !== 0);
    const rows = [];
    rows.push({ label: L('EBIT', 'الربح قبل الفوائد والزكاة والضريبة (EBIT)'), cells: ebit });
    if (hasDep) {
      rows.push({ label: L('Add back: depreciation', 'يضاف: الإهلاك'), cells: dep.map((v) => (v == null || !isFinite(v) ? null : Math.abs(v))) });
      rows.push({ label: '= EBITDA', strong: true, cells: eb });
      rows.push({ noteRow: true, note: fromCf
        ? L('The depreciation is the figure the file states in its own cash-flow statement. It is not an operating expense in the income statement, so it is added back here and nowhere else.',
          'الإهلاك هو الرقم اللي الملف بيقوله في قائمة التدفقات النقدية بتاعته. هو مش مصروف تشغيلي في قائمة الدخل، فبيتضاف هنا وبس.')
        : L('The depreciation is the figure the income statement states.', 'الإهلاك هو الرقم اللي قائمة الدخل بتقوله.') });
    } else {
      /* no depreciation line: the row says so in words instead of printing the EBIT again under
         another name, and the note under the table says what the reader is looking at */
      rows.push({ label: L('Add back: depreciation', 'يضاف: الإهلاك'), text: true, cells: ps.map(() => L('not in the file', 'غير متاح')) });
      rows.push({ label: '= EBITDA', strong: true, cells: eb });
      rows.push({ noteRow: true, note: L('The file states no depreciation line, so the EBITDA here is the EBIT itself.',
        'الملف مافيهوش سطر إهلاك، فالـ EBITDA هنا = EBIT.') });
    }
    return {
      key: 'ebitda',
      title: L('EBITDA, built line by line', 'بناء EBITDA، سطر بسطر'),
      cols: [L('Line', 'البند')].concat(ps.map((p) => p.label || p.key || '')),
      rows: rows
    };
  }
  /* ---------- does every column close ----------
     The report is arithmetic a reader checks with a pencil: gross profit less the operating
     expenses is the operating income, plus other income is EBIT, less finance costs is the profit
     before tax, less tax is the net profit, and the balance sheet closes on total assets. Every
     column is tested here; a column that does not close stops the report instead of printing a
     figure nobody can tie. A missing depreciation line is a warning, not an error: the reader is
     told, and the report still prints. */
  function balanceCheck(M) {
    const ps = (M && M.periods) || [], vals = (M && M.values) || {};
    const fails = [], warns = [];
    const near = (a, b) => Math.abs(a - b) < Math.max(1, Math.abs(b) * 0.001);
    const STEP = {
      gp: [L('gross profit less cost of sales', 'إجمالي الربح ناقص تكلفة المبيعات'), L('Gross profit', 'إجمالي الربح')],
      op: [L('gross profit less operating expenses', 'إجمالي الربح ناقص المصروفات التشغيلية'), L('Operating income', 'الربح التشغيلي')],
      ebit: [L('operating income plus other income', 'الربح التشغيلي زائد إيرادات أخرى'), L('EBIT', 'EBIT')],
      pretax: [L('EBIT less finance costs', 'EBIT ناقص تكاليف التمويل'), L('Profit before tax', 'الربح قبل الضريبة')],
      np: [L('profit before tax less tax', 'الربح قبل الضريبة ناقص الضريبة'), L('Net profit', 'صافي الربح')],
      ta: [L('liabilities plus equity', 'الالتزامات زائد حقوق الملكية'), L('Total assets', 'إجمالي الأصول')]
    };
    ps.forEach((p) => {
      const v = vals[p.key] || {}, lab = p.label || p.key || '';
      const test = (k, want) => { if (want == null || v[k] == null) return; if (!near(v[k], want)) fails.push({ period: lab, key: k, step: STEP[k][0], row: STEP[k][1], shown: v[k], adds: want }); };
      if (v.rev != null && v.cogs != null) test('gp', v.rev - Math.abs(v.cogs));
      if (v.gp != null && v.opex != null) test('op', v.gp - Math.abs(v.opex));
      if (v.op != null) test('ebit', v.op + (v.other_income || 0));
      if (v.ebit != null && v.int_exp != null) test('pretax', v.ebit - Math.abs(v.int_exp));
      if (v.pretax != null && v.tax_exp != null) test('np', v.pretax - Math.abs(v.tax_exp));
      if (v.ta != null && (v.tl != null || v.teq != null)) test('ta', (v.tl || 0) + (v.teq || 0));
      if (v.ebit != null && v.dep_exp == null && v.dep_cf == null) warns.push({ period: lab, key: 'ebitda', note: L('no depreciation line in the file', 'مفيش سطر إهلاك في الملف') });
    });
    return { ok: !fails.length, fails: fails, warns: warns, periods: ps.map((p) => p.label || p.key || '') };
  }
  /* ---------- the cash bridge, line by line ----------
     The statement the app builds from two balance sheets, printed the way a reader checks it: the
     cash at the start, every line that moved it with its own name and figure, the three section
     totals, the net change, and the cash at the end - which must be the figure the balance sheet
     prints. A line whose two dates are not both in the file is not quietly dropped: it is named once
     under the table. A difference that cannot be tied is printed as a figure with a note, never
     plugged into a line so the bridge closes by itself. */
  function cashBridge(M, R) {
    const ps = ((M && M.periods) || []);
    const keys = ps.map((p) => p.key);
    const labels = ps.map((p) => p.label || p.key || '');
    const vals = (M && M.values) || {};
    const cfs = cfPairs(M);
    if (keys.length < 2 || !cfs.some((r) => r)) return null;
    const cashAt = (i) => ((vals[keys[i]] || {}).cash_total);
    /* the statement for period i is built from i-1 to i, so the first period has no column */
    const cellsOf = (pick) => labels.map((_, i) => (i && cfs[i - 1]) ? pick(cfs[i - 1], i) : null);
    const rows = [];
    const seen = { operating: [], investing: [], financing: [] };
    const partial = [];
    for (const sec of ['operating', 'investing', 'financing']) {
      for (const r of cfs) {
        if (!r) continue;
        for (const ln of (r.lines[sec] || [])) if (seen[sec].indexOf(ln.key) < 0) seen[sec].push(ln.key);
        for (const k of (r.partial || [])) if (partial.indexOf(k) < 0) partial.push(k);
      }
    }
    rows.push({ label: L('Cash at the start of the period', 'النقد في أول الفترة'), blank: [0], cells: cellsOf((r, i) => cashAt(i - 1)) });
    const secHead = { operating: L('Operating activities', 'الأنشطة التشغيلية'),
      investing: L('Investing activities', 'الأنشطة الاستثمارية'),
      financing: L('Financing activities', 'الأنشطة التمويلية') };
    const secTotal = { operating: [L('Net cash from operating activities', 'صافي النقد من الأنشطة التشغيلية'), 'cfo'],
      investing: [L('Net cash from investing activities', 'صافي النقد من الأنشطة الاستثمارية'), 'cfi'],
      financing: [L('Net cash from financing activities', 'صافي النقد من الأنشطة التمويلية'), 'cff'] };
    for (const sec of ['operating', 'investing', 'financing']) {
      if (!seen[sec].length) continue;
      rows.push({ head: true, group: secHead[sec] });
      for (const k of seen[sec]) {
        const cells = cellsOf((r) => { const ln = (r.lines[sec] || []).find((y) => y.key === k); return ln ? ln.value : null; });
        if (!cells.some((v) => v != null)) continue;
        rows.push({ label: cfLabel(k), blank: [0], cells: cells });
      }
      rows.push({ label: '= ' + secTotal[sec][0], strong: true, blank: [0], cells: cellsOf((r) => r[secTotal[sec][1]]) });
    }
    rows.push({ label: '= ' + L('Net change in cash', 'صافي التغير في النقدية'), strong: true, blank: [0], cells: cellsOf((r) => r.net) });
    rows.push({ label: L('Cash at the end of the period', 'النقد في آخر الفترة'), strong: true, blank: [0], cells: cellsOf((r, i) => cashAt(i)) });
    const diffs = cfs.filter((r) => r && r.difference != null && Math.abs(r.difference) > 0.5);
    if (diffs.length) {
      rows.push({ label: L('Difference not explained by the lines above', 'فرق مش متفسر بالسطور اللي فوق'), blank: [0], cells: cellsOf((r) => r.difference) });
    }
    const p0 = ps[0] || {};
    rows.push({ noteRow: true, note: L('No cash flow for ' + (p0.label || p0.key || '') + ': the statement is built from two balance sheets, so that column is empty.',
      'مفيش قائمة تدفقات لسنة ' + (p0.label || p0.key || '') + ': القائمة بتتبني من ميزانيتين، فالعمود ده فاضي.') });
    if (partial.length) {
      const names = partial.map((k) => cfLabel(k)).join(' · ');
      rows.push({ noteRow: true, note: L('These lines are not in the bridge because their balance is missing on one of the two dates: ' + names,
        'السطور دي مش داخلة الجسر لأن رصيدها مش موجود في واحد من التاريخين: ' + names) });
    }
    if (diffs.length) {
      rows.push({ noteRow: true, note: L('The difference above is left as it is: it is the part of the movement in cash the file cannot explain, and closing it by force would put a figure in the report that the file does not carry.',
        'الفرق اللي فوق سايبه زي ما هو: ده الجزء من حركة النقد اللي الملف مش قادر يفسره، وقفله بالعافية بيحط في التقرير رقم مش موجود في الملف.') });
    } else {
      rows.push({ noteRow: true, note: L('The bridge closes on the cash the balance sheet prints in every period: no difference.',
        'الجسر بيقفل على النقد اللي الميزانية بتطبعه في كل فترة: مفيش فرق.') });
    }
    return {
      key: 'cashbridge',
      title: L('The cash bridge, line by line', 'جسر النقدية، سطر بسطر'),
      cols: [L('Line', 'البند')].concat(labels),
      rows: rows
    };
  }

  /* ---------- the seven pictures ----------
     Drawn as SVG from the model's own figures, never from a canvas: the report is printed from a
     hidden page where a canvas has nothing to draw itself with, and vector art stays sharp at any
     size and can be measured the way a number can. One picture per question a reader asks first:
     what the revenue did and what it left, where the money went, what the balance sheet is made of,
     what the three margins did, what each activity did to the cash, how much cash was left at the
     end of each period, and who funds the assets. Every bar carries its own figure over it, every
     axis is round steps with a zero line, and the periods run in the table's own order: the first
     period sits on the right in Arabic, on the left in English. */
  const rpRTL = () => (typeof RT !== 'undefined' && RT.rtl ? !!RT.rtl() : false);
  const rpLabels = (M) => ((M && M.periods) || []).map((p) => String(p.label || p.key || ''));
  const rpSer = (M, k) => ((M && M.periods) || []).map((p) => ((((M || {}).values || {})[p.key]) || {})[k]);
  const rpShare = (M, k, b) => {
    const a = rpSer(M, k), d = rpSer(M, b);
    return a.map((v, i) => (v == null || !isFinite(v) || d[i] == null || !isFinite(d[i]) || d[i] === 0 ? null : (v / d[i]) * 100));
  };
  const rpNum = (v) => (v == null || !isFinite(v) ? '' : (v < 0 ? '-' : '') + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 0 }));
  const rpNice = (range, target) => {
    const raw = Math.abs(range) / Math.max(1, target || 4);
    if (!isFinite(raw) || raw <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / p;
    const m = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return m * p;
  };
  const rpScale = (vals, target) => {
    let hi = 0, lo = 0;
    vals.forEach((v) => { if (v == null || !isFinite(v)) return; if (v > hi) hi = v; if (v < lo) lo = v; });
    if (hi === 0 && lo === 0) return null;
    const step = rpNice(hi - lo, target || 4);
    hi = Math.ceil(hi / step) * step;
    lo = Math.floor(lo / step) * step;
    if (hi === lo) hi = lo + step;
    return { hi: hi, lo: lo, step: step };
  };
  /* the frame every picture shares: round gridlines, a darker zero line, and the figures in a right
     gutter. The gutter figures carry direction="ltr" - the page is right to left, and an rtl text
     box turns "12,000" round and an end anchor into a start anchor, which cuts a figure to its first
     digit. */
  function rpFrame(sc, o) {
    const W = o.W, H = o.H, padT = o.padT, padB = o.padB, padL = o.padL, padR = o.padR;
    const plotH = H - padT - padB;
    const yOf = (v) => padT + plotH - ((v - sc.lo) / (sc.hi - sc.lo)) * plotH;
    let g = '';
    for (let k = 0; k < 60; k++) {
      const v = sc.lo + k * sc.step;
      if (v > sc.hi + 1e-9) break;
      const y = yOf(v);
      const zero = Math.abs(v) < 1e-9;
      g += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR).toFixed(1) + '" y2="' + y.toFixed(1)
        + '" stroke="' + (zero ? '#a99e8b' : '#e8e1d4') + '" stroke-width="' + (zero ? 1.2 : 0.7) + '"/>';
      g += '<text x="' + (W - padR + 5).toFixed(1) + '" y="' + (y + 3.4).toFixed(1) + '" font-size="11" fill="#6b6558" direction="ltr">'
        + (o.axis ? o.axis(v) : fmtK(v)) + '</text>';
    }
    return { g: g, yOf: yOf, plotH: plotH };
  }
  /* bars over one shared scale: grouped (two or three series side by side) or stacked (one column
     per period, its parts one on top of the other, the period's total over the column). */
  function rpGroup(labels, series, o) {
    const W = 720, H = o.H || 196, padT = 24, padB = 26, padL = 10, padR = 62;
    const plotH = H - padT - padB, plotW = W - padL - padR;
    const all = [];
    series.forEach((s) => s.vals.forEach((v) => { if (v != null && isFinite(v)) all.push(v); }));
    const sc = o.fixed || rpScale(all, 4);
    if (!sc || !labels.length) return '';
    const fr = rpFrame(sc, { W: W, H: H, padT: padT, padB: padB, padL: padL, padR: padR, axis: o.axis });
    const yOf = fr.yOf, zeroY = yOf(0);
    const n = labels.length, ns = series.length, slot = plotW / n;
    const rtl = rpRTL();
    const cx = (i) => (rtl ? padL + plotW - slot * (i + 0.5) : padL + slot * (i + 0.5));
    const bw = o.stack ? Math.min(58, slot * 0.56) : Math.min(44, (slot * 0.68) / Math.max(1, ns));
    const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 64))));
    const ink = o.ink || '#26221c';
    let g = '';
    labels.forEach((lab, i) => {
      const c = cx(i);
      if (o.stack) {
        let acc = 0;
        series.forEach((s) => {
          const v = s.vals[i];
          if (v == null || !isFinite(v) || !v) return;
          const y0 = yOf(acc), y1 = yOf(acc + v);
          const top = Math.min(y0, y1), h = Math.abs(y1 - y0);
          g += '<rect x="' + (c - bw / 2).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1)
            + '" height="' + Math.max(0.8, h - 0.7).toFixed(1) + '" fill="' + s.colour + '"/>';
          /* a figure inside a segment only where the segment can hold it: a stack of twelve
             periods put «7K 4K 20K» on top of each other and the reader saw a smear */
          if (o.seg && h > 15 && bw >= 30) {
            g += '<text x="' + c.toFixed(1) + '" y="' + (top + h / 2 + 3.2).toFixed(1) + '" text-anchor="middle" font-size="9.5" fill="'
              + (o.segInk || '#26221c') + '" direction="ltr">' + o.seg(v) + '</text>';
          }
          acc += v;
        });
        if (o.total !== false) {
          if (bw >= 20) g += '<text x="' + c.toFixed(1) + '" y="' + (yOf(acc) - 5).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="700" fill="'
            + ink + '" direction="ltr">' + (o.total ? o.total(acc) : fmtK(acc)) + '</text>';
        }
      } else {
        const start = c - (ns * bw + (ns - 1) * 3) / 2;
        series.forEach((s, j) => {
          const v = s.vals[i];
          if (v == null || !isFinite(v)) return;
          const x = start + j * (bw + 3), y = yOf(v);
          const top = Math.min(y, zeroY), h = Math.max(1.2, Math.abs(y - zeroY));
          g += '<rect x="' + x.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1)
            + '" fill="' + s.colour + '" rx="2"/>';
          const ly = v >= 0 ? top - 4.5 : top + h + 9.5;
          /* a figure over a bar narrower than its own text prints as one long smear ("38.038.038.0"):
             where the bars are packed, the number is left off and the bar keeps its height */
          if (bw >= 20) {
            g += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="middle" font-size="' + (o.fs || 10.5)
              + '" font-weight="600" fill="' + ink + '" direction="ltr">' + (o.label ? o.label(v) : fmtK(v)) + '</text>';
          }
        });
      }
      g += '<line x1="' + c.toFixed(1) + '" y1="' + (padT + plotH).toFixed(1) + '" x2="' + c.toFixed(1) + '" y2="' + (padT + plotH + 3.5)
        + '" stroke="#a99e8b"/>';
      /* twelve periods in one plot printed every label on top of the next: only the labels the
         plot can hold are drawn, and the first and the last always are */
      if (labelEvery === 1 || ((n - 1 - i) % labelEvery === 0)) {
        g += '<text x="' + c.toFixed(1) + '" y="' + (H - 8).toFixed(1) + '" text-anchor="middle" font-size="11" fill="#4d4740">' + lab + '</text>';
      }
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" xmlns="http://www.w3.org/2000/svg" role="img">' + fr.g + g + '</svg>';
  }
  function svgRevenueMargin(M, R) {
    const labels = rpLabels(M);
    const rev = rpSer(M, 'rev'), gp = rpSer(M, 'gp');
    if (labels.length < 2) return '';
    if (!rev.some((v) => v != null && isFinite(v))) return '';
    const svg = rpGroup(labels, [{ colour: '#2f6f8f', vals: rev }, { colour: '#e8a13a', vals: gp }], { H: 226, fs: 10.5 });
    if (!svg) return '';
    return {
      svg: svg,
      legend: [['#2f6f8f', L('Revenue', 'الإيرادات')], ['#e8a13a', L('Gross profit', 'إجمالي الربح')]]
    };
  }
  function svgExpenses(M, R) {
    const labels = rpLabels(M);
    const parts = [['cogs', 'Cost of sales', 'تكلفة المبيعات', '#c9a227'], ['admin', 'Administrative', 'إدارية', '#2f6f8f'],
      ['selling', 'Selling', 'بيع', '#6f8f6a'], ['dep_exp', 'Depreciation', 'إهلاك', '#8f6f2f'],
      ['other_exp', 'Other', 'أخرى', '#7a7a7a'], ['int_exp', 'Finance costs', 'تمويل', '#a34b4b']];
    const series = parts.map((p) => ({ colour: p[3], vals: rpSer(M, p[0]).map((v) => (v == null || !isFinite(v) ? null : Math.abs(v))) }));
    if (!series.some((s) => s.vals.some((v) => v != null && v > 0))) return '';
    const svg = rpGroup(labels, series, { stack: true, H: 230, seg: (v) => fmtK(v) });
    if (!svg) return '';
    return { svg: svg, legend: parts.map((p) => [p[3], L(p[1], p[2])]) };
  }
  function svgBalance(M, R) {
    const labels = rpLabels(M);
    const A = [['ca', L('Current assets', 'أصول متداولة'), '#2f6f8f'], ['nca', L('Non-current assets', 'أصول غير متداولة'), '#7fa3b8']];
    const F = [['cl', L('Current liabilities', 'التزامات متداولة'), '#c9a227'], ['ncl', L('Non-current liabilities', 'التزامات غير متداولة'), '#e0c473'],
      ['teq', L('Equity', 'حقوق الملكية'), '#6f8f6a']];
    const ta = rpSer(M, 'ta').map((v) => (v == null || !isFinite(v) ? null : Math.abs(v)));
    if (ta.filter((v) => v != null && v > 0).length < 2) return '';
    const sc = rpScale(ta, 4);
    if (!sc) return '';
    const W = 720, H = 196, padT = 24, padB = 26, padL = 10, padR = 62;
    const plotH = H - padT - padB, plotW = W - padL - padR;
    const fr = rpFrame(sc, { W: W, H: H, padT: padT, padB: padB, padL: padL, padR: padR });
    const yOf = fr.yOf;
    const n = labels.length, slot = plotW / n, rtl = rpRTL();
    const cx = (i) => (rtl ? padL + plotW - slot * (i + 0.5) : padL + slot * (i + 0.5));
    const bw = Math.min(34, slot * 0.24);
    const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 64))));
    let g = '';
    labels.forEach((lab, i) => {
      const c = cx(i);
      const col = (rows, x0) => {
        let acc = 0;
        rows.forEach((r) => {
          const v = Math.abs(Number(rpSer(M, r[0])[i]) || 0);
          if (!v) return;
          const y0 = yOf(acc), y1 = yOf(acc + v);
          const top = Math.min(y0, y1), h = Math.abs(y1 - y0);
          g += '<rect x="' + x0.toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0.8, h - 0.7).toFixed(1)
            + '" fill="' + r[2] + '"/>';
          if (h > 13 && bw >= 18) {
            g += '<text x="' + (x0 + bw / 2).toFixed(1) + '" y="' + (top + h / 2 + 3.2).toFixed(1) + '" text-anchor="middle" font-size="9.5" fill="#26221c" direction="ltr">'
              + fmtK(v) + '</text>';
          }
          acc += v;
        });
        return acc;
      };
      const gap = bw * 0.95;
      col(A, c - gap / 2 - bw);
      const tot = col(F, c + gap / 2);
      if (ta[i] != null && labelEvery === 1) {
        g += '<text x="' + c.toFixed(1) + '" y="' + (yOf(Math.max(ta[i], tot)) - 5).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#26221c" direction="ltr">'
          + fmtK(ta[i]) + '</text>';
      }
      g += '<line x1="' + c.toFixed(1) + '" y1="' + (padT + plotH).toFixed(1) + '" x2="' + c.toFixed(1) + '" y2="' + (padT + plotH + 3.5) + '" stroke="#a99e8b"/>';
      if (labelEvery === 1 || ((n - 1 - i) % labelEvery === 0)) {
        g += '<text x="' + c.toFixed(1) + '" y="' + (H - 8).toFixed(1) + '" text-anchor="middle" font-size="11" fill="#4d4740">' + lab + '</text>';
      }
    });
    return {
      svg: '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" xmlns="http://www.w3.org/2000/svg" role="img">' + fr.g + g + '</svg>',
      legend: A.concat(F).map((r) => [r[2], r[1]])
    };
  }
  function svgMargins(M, R) {
    const labels = rpLabels(M);
    const series = [
      { colour: '#2f6f8f', vals: rpShare(M, 'gp', 'rev') },
      { colour: '#c9a227', vals: rpShare(M, 'op', 'rev') },
      { colour: '#6f8f6a', vals: rpShare(M, 'np', 'rev') }
    ];
    if (!series.some((s) => s.vals.some((v) => v != null))) return '';
    const svg = rpGroup(labels, series, { H: 192, fs: 10, label: (v) => U.fixed(v, 1) });
    if (!svg) return '';
    return {
      svg: svg,
      legend: [['#2f6f8f', L('Gross margin', 'هامش الربح الإجمالي')], ['#c9a227', L('Operating margin', 'هامش الربح التشغيلي')],
        ['#6f8f6a', L('Net margin', 'هامش الربح الصافي')]]
    };
  }
  function svgCashActivity(M, R) {
    const cfs = cfPairs(M), labels = rpLabels(M).slice(1);
    if (!cfs.some((r) => r)) return '';
    const get = (k) => cfs.map((r) => (r && r[k] != null && isFinite(r[k]) ? r[k] : null));
    const series = [
      { colour: '#2f6f8f', vals: get('cfo') },
      { colour: '#c9a227', vals: get('cfi') },
      { colour: '#6f8f6a', vals: get('cff') }
    ];
    const svg = rpGroup(labels, series, { H: 196, fs: 10 });
    if (!svg) return '';
    return {
      svg: svg,
      legend: [['#2f6f8f', L('Operating', 'تشغيلية')], ['#c9a227', L('Investing', 'استثمارية')], ['#6f8f6a', L('Financing', 'تمويلية')]]
    };
  }
  function svgCashEnd(M, R) {
    const labels = rpLabels(M), vals = rpSer(M, 'cash_total');
    if (vals.filter((v) => v != null && isFinite(v)).length < 2) return '';
    const svg = rpGroup(labels, [{ colour: '#2f6f8f', vals: vals }], { H: 192, fs: 10.5 });
    if (!svg) return '';
    return { svg: svg, legend: [['#2f6f8f', L('Cash at the end of the period', 'النقدية في آخر الفترة')]] };
  }
  function svgFunding(M, R) {
    const labels = rpLabels(M);
    const series = [
      { colour: '#c9a227', vals: rpShare(M, 'cl', 'ta') },
      { colour: '#e0c473', vals: rpShare(M, 'ncl', 'ta') },
      { colour: '#6f8f6a', vals: rpShare(M, 'teq', 'ta') }
    ];
    if (!series.some((s) => s.vals.some((v) => v != null))) return '';
    /* the funding chart opens its own page (the balance-sheet chart sits with the statement), so it
       carries that page: at 192 the page stopped about a fifth short of the footer */
    const svg = rpGroup(labels, series, { stack: true, H: 340, fixed: { lo: 0, hi: 100, step: 25 }, seg: (v) => U.fixed(v, 1), total: false,
      axis: (v) => U.fixed(v, 0) });
    if (!svg) return '';
    return {
      svg: svg,
      legend: [['#c9a227', L('Current liabilities', 'التزامات متداولة')], ['#e0c473', L('Non-current liabilities', 'التزامات غير متداولة')],
        ['#6f8f6a', L('Equity', 'حقوق الملكية')]]
    };
  }
  function charts(M, R) {
    const out = [];
    const push = (titleEn, titleAr, c) => { if (c && c.svg) out.push({ title: L(titleEn, titleAr), svg: c.svg, legend: c.legend || [] }); };
    push('Revenue, and the gross profit it left', 'الإيرادات، وإجمالي الربح اللي فضل منها', svgRevenueMargin(M, R));
    push('Where the money went', 'فين الفلوس راحت', svgExpenses(M, R));
    push('What the balance sheet is made of', 'الميزانية مكونة من إيه', svgBalance(M, R));
    push('The three margins as a share of revenue', 'الهوامش الثلاثة كنسبة من الإيرادات', svgMargins(M, R));
    push('What each activity did to the cash', 'كل نشاط عمل إيه في النقدية', svgCashActivity(M, R));
    push('The cash at the end of each period', 'النقدية في آخر كل فترة', svgCashEnd(M, R));
    push('Who funds the assets', 'مين بيمول الأصول', svgFunding(M, R));
    return out;
  }

  /* ---------- the written commentary ----------
     Written from the figures only: every sentence carries the numbers it is about, printed the
     same way the tables print them, and the lines of the file it read them from are printed under
     it. Nothing here is about the company's business, history or market - those are the owner's
     own words, typed on the report settings, and this program never writes them. A sentence whose
     numbers are not in the file is not printed at all. */
  const FIG_ALIAS = {
    rev: ['revenue', 'revenue_total'], gp: ['gross_profit'], np: ['net_profit'],
    opex: ['opex_total'], ta: ['assets_total'], tl: ['liab_total'], teq: ['equity_total'],
    nca: ['nca_total'], ca: ['ca_total'], cl: ['cl_total'], ncl: ['ncl_total'],
    cash_total: ['cash'], ppe: ['ppe'], ppe_net: ['ppe']
  };
  /* a total the map builds from its own lines has no row of its own, so the rows behind it are
     named instead: the sentence then points at the lines the figure was actually added up from */
  const FIG_PARTS = {
    ta: ['nca', 'ca'], ca: ['inventory', 'ar', 'cash', 'prepaid', 'other_ca'],
    nca: ['ppe_net', 'intangibles', 'lt_inv', 'other_nca'],
    tl: ['cl', 'ncl'], cl: ['ap', 'st_debt', 'accrued', 'tax_pay', 'deferred_rev', 'other_cl'],
    ncl: ['lt_debt', 'other_ncl'], teq: ['capital', 'reserves', 'retained'],
    gp: ['rev', 'cogs'], np: ['pretax', 'tax_exp'], opex: ['admin', 'selling', 'dep_exp', 'other_exp'],
    le_total: ['tl', 'teq']
  };
  function commentary(M, R) {
    const ps = ((M && M.periods) || []);
    if (ps.length < 2) return null;
    const vals = (M && M.values) || {};
    const ks = ps.map((p) => p.key);
    const V = (k, i) => (vals[ks[i]] || {})[k];
    const lab = (i) => ps[i].label || ps[i].key;
    const first = 0, last = ks.length - 1, prev = last - 1;
    const ser = (k) => ks.map((_, i) => V(k, i));
    const has = (k) => ser(k).some((v) => v != null && isFinite(v));
    const used = (M && M.used) || [];
    /* the row that owns a line: the line's own key, or the name the dictionary gave it. A total
       the map built from its own lines has no row of its own, and then no row is claimed. */
    const rowsFor = (k, depth) => {
      const names = [k].concat(FIG_ALIAS[k] || []);
      const hit = [];
      for (const n of names) { const u = used.find((x) => x.key === n && !x.dup); if (u) hit.push(u); }
      if (hit.length) return hit;
      if ((depth || 0) > 2) return [];
      const parts = FIG_PARTS[k] || [];
      let out = [];
      for (const p2 of parts) out = out.concat(rowsFor(p2, (depth || 0) + 1));
      return out;
    };
    const srcOf = (keys2) => {
      const out = [];
      for (const k of keys2) {
        for (const u of rowsFor(k, 0)) {
          const sheet = u.sheet || (M && M.sheetName) || '';
          if (!out.some((x) => x.row === u.row && x.sheet === sheet)) out.push({ sheet: sheet, row: u.row });
        }
      }
      return out;
    };
    const paras = [];
    const say = (en, ar, srcKeys) => paras.push({ text: L(en, ar), src: srcOf(srcKeys || []) });
    /* the numbers are printed as plain figures; the page wraps each one in an LTR island when it
       renders the sentence, because in an Arabic line the minus and the per-cent sign otherwise
       jump to the other side of the digits ("-2.3%" printed "%2.3-") and read as another figure */
    const ISO = (t) => t;
    const fig = (v) => (v == null || !isFinite(v) ? null : ISO((v < 0 ? '-' : '') + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 0 })));
    const sg = (v, d) => (v == null || !isFinite(v) ? null : ISO((v > 0 ? '+' : '') + U.fixed(Math.abs(v) < 0.05 ? 0 : v, d == null ? 1 : d)));
    const pts = (v) => (v == null || !isFinite(v) ? null : ISO(U.fixed(Math.abs(v) < 0.05 ? 0 : v, 1)) + ' ' + L('points', 'نقطة'));
    const share = (k, b, i) => { const a = V(k, i), bb = V(b, i); return (a == null || bb == null || bb === 0 ? null : (a / bb) * 100); };
    const chg = (k) => { const a = V(k, first), b = V(k, last); return (a == null || b == null || a === 0 ? null : ((b - a) / Math.abs(a)) * 100); };
    const shareSeries = (k, b) => ks.map((_, i) => share(k, b, i));
    /* Arabic prose says "بالمئة": the embedded font's per-cent sign draws a tail that reads as a
       stray Latin letter right after the figure, and the word carries no such tail */
    const isAr = () => L('en', 'ar') === 'ar';
    const P = (v, d) => { const t = pct(v, d); return t == null ? t : (isAr() ? t.replace('%', '') + ' بالمئة' : t); };
    /* a signed percentage: the sign, the figure, and the unit the language uses */
    const SP = (v, d) => { const t = sg(v, d); return t == null ? t : t + (isAr() ? ' بالمئة' : '%'); };
    const maxOf = (arr) => { let bi = -1, bv = null; arr.forEach((v, i) => { if (v != null && (bv == null || v > bv)) { bv = v; bi = i; } }); return { i: bi, v: bv }; };
    const minOf = (arr) => { let bi = -1, bv = null; arr.forEach((v, i) => { if (v != null && (bv == null || v < bv)) { bv = v; bi = i; } }); return { i: bi, v: bv }; };

    /* 1. revenue: the span, and the last move */
    if (has('rev')) {
      const r0 = V('rev', first), r1 = V('rev', last), rp = V('rev', prev);
      const tot = chg('rev'), yoy = (rp ? ((r1 - rp) / Math.abs(rp)) * 100 : null);
      say('Revenue went from ' + fig(r0) + ' in ' + lab(first) + ' to ' + fig(r1) + ' in ' + lab(last)
        + (tot == null ? '' : ', ' + sg(tot) + '% over the ' + ks.length + ' periods')
        + (yoy == null ? '' : ', and ' + sg(yoy) + '% against ' + lab(prev)) + '.',
      'الإيرادات مشيت من ' + fig(r0) + ' في ' + lab(first) + ' لـ ' + fig(r1) + ' في ' + lab(last)
        + (tot == null ? '' : '، ' + sg(tot) + ' بالمئة على ' + ks.length + ' فترات')
        + (yoy == null ? '' : '، و ' + sg(yoy) + ' بالمئة عن ' + lab(prev)) + '.', ['rev']);
    }
    /* 2. the gross margin, and where its high point was */
    if (has('gp') && has('rev')) {
      const a = share('gp', 'rev', first), b = share('gp', 'rev', last), hi = maxOf(shareSeries('gp', 'rev'));
      if (a != null && b != null) {
        say('Gross profit was ' + P(a) + ' of revenue in ' + lab(first) + ' and ' + P(b) + ' in ' + lab(last)
          + (b - a == 0 ? ', the same share' : ', ' + pts(b - a))
          + (hi.v == null ? '' : ', and the highest share was ' + P(hi.v) + ' in ' + lab(hi.i)) + '.',
        'إجمالي الربح كان ' + P(a) + ' من الإيرادات في ' + lab(first) + ' و ' + P(b) + ' في ' + lab(last)
          + (b - a == 0 ? '، نفس النسبة' : '، بفرق ' + pts(b - a))
          + (hi.v == null ? '' : '، وأعلى نسبة كانت ' + P(hi.v) + ' في ' + lab(hi.i)) + '.', ['gp', 'rev']);
      }
    }
    /* 3. operating profit and operating expenses as shares of revenue */
    if (has('ebit') && has('rev')) {
      const a = share('op', 'rev', first), b = share('op', 'rev', last);
      if (a != null && b != null) {
        say('Operating profit was ' + P(a) + ' of revenue in ' + lab(first) + ' and ' + P(b) + ' in ' + lab(last) + '.',
          'الربح التشغيلي كان ' + P(a) + ' من الإيرادات في ' + lab(first) + ' و ' + P(b) + ' في ' + lab(last) + '.', ['op', 'rev']);
      }
    }
    if (has('opex') && has('rev')) {
      const a = share('opex', 'rev', first), b = share('opex', 'rev', last);
      if (a != null && b != null) {
        say('Operating expenses came to ' + P(a) + ' of revenue in ' + lab(first) + ' and ' + P(b) + ' in ' + lab(last) + '.',
          'المصروفات التشغيلية كانت ' + P(a) + ' من الإيرادات في ' + lab(first) + ' و ' + P(b) + ' في ' + lab(last) + '.', ['opex', 'rev']);
      }
    }
    /* 4. net profit */
    if (has('np') && has('rev')) {
      const a = share('np', 'rev', first), b = share('np', 'rev', last), lo = minOf(shareSeries('np', 'rev'));
      if (a != null && b != null) {
        say('Net profit was ' + P(a) + ' of revenue in ' + lab(first) + ' and ' + P(b) + ' in ' + lab(last)
          + (lo.v == null || lo.i === first || lo.i === last ? '' : ', and its lowest share was ' + P(lo.v) + ' in ' + lab(lo.i)) + '.',
        'صافي الربح كان ' + P(a) + ' من الإيرادات في ' + lab(first) + ' و ' + P(b) + ' في ' + lab(last)
          + (lo.v == null || lo.i === first || lo.i === last ? '' : '، وأقل نسبة كانت ' + P(lo.v) + ' في ' + lab(lo.i)) + '.', ['np', 'rev']);
      }
    }
    /* 5. finance costs: money, and what they are as a share of revenue */
    if (has('int_exp')) {
      const a = V('int_exp', first), b = V('int_exp', last);
      const sa = share('int_exp', 'rev', first), sb = share('int_exp', 'rev', last);
      say('Finance costs were ' + fig(a) + ' in ' + lab(first) + ' and ' + fig(b) + ' in ' + lab(last)
        + (sa == null || sb == null ? '' : ' (' + P(sa) + ' and ' + P(sb) + ' of revenue)') + '.',
      'تكاليف التمويل كانت ' + fig(a) + ' في ' + lab(first) + ' و ' + fig(b) + ' في ' + lab(last)
        + (sa == null || sb == null ? '' : '، أي ' + P(sa) + ' و ' + P(sb) + ' من الإيرادات') + '.', ['int_exp', 'rev']);
    }
    /* 6. does the balance sheet close, period by period */
    if (has('le_total') && has('ta')) {
      const ss = shareSeries('le_total', 'ta');
      const all = ss.filter((v) => v != null);
      const flat = all.length === ks.length && all.every((v) => Math.abs(v - 100) <= 0.05);
      if (flat) {
        say('Total liabilities and equity came to 100.0% of total assets in each of the ' + ks.length + ' periods.',
          'إجمالي الالتزامات وحقوق الملكية طلع 100.0 بالمئة من إجمالي الأصول في كل الفترات الـ' + ks.length + '.', ['le_total', 'ta']);
      } else if (all.length) {
        say('Total liabilities and equity came to ' + P(ss[first]) + ' of total assets in ' + lab(first) + ' and ' + P(ss[last]) + ' in ' + lab(last) + '.',
          'إجمالي الالتزامات وحقوق الملكية طلع ' + P(ss[first]) + ' من إجمالي الأصول في ' + lab(first) + ' و ' + P(ss[last]) + ' في ' + lab(last) + '.', ['le_total', 'ta']);
      }
    }
    /* 7. the shape of the assets, each as a share of total assets */
    if (has('ta')) {
      const parts = [];
      const part = (k, en, ar) => {
        const a = share(k, 'ta', first), b = share(k, 'ta', last);
        if (a == null || b == null) return;
        parts.push({ en: en + ' ' + P(a) + ' and ' + P(b), ar: ar + ' ' + P(a) + ' و ' + P(b), k: k });
      };
      part('nca', 'non-current assets were', 'الأصول غير المتداولة كانت');
      part('inventory', 'inventory was', 'المخزون كان');
      part('ar', 'receivables were', 'العملاء كانوا');
      part('cash_total', 'cash was', 'النقدية كانت');
      if (parts.length) {
        const en = parts.map((p) => p.en).join(', ').replace(/^[a-z]/, (c) => c.toUpperCase());
        say(en + ', as a share of total assets in ' + lab(first) + ' and ' + lab(last) + '.',
          parts.map((p) => p.ar).join('، ') + ' من إجمالي الأصول في ' + lab(first) + ' و ' + lab(last) + '.',
          ['ta'].concat(parts.map((p) => p.k)));
      }
    }
    /* 8. how it is funded */
    if (has('tl') && has('ta')) {
      const a = share('tl', 'ta', first), b = share('tl', 'ta', last);
      const la = share('lt_debt', 'ta', first), lb = share('lt_debt', 'ta', last);
      const ea = share('teq', 'ta', first), eb = share('teq', 'ta', last);
      if (a != null && b != null) {
        say('Total liabilities were ' + P(a) + ' of total assets in ' + lab(first) + ' and ' + P(b) + ' in ' + lab(last)
          + (b - a === 0 ? '' : ' (' + pts(b - a) + ')')
          + (la == null || lb == null ? '' : ', of which long-term debt was ' + P(la) + ' and ' + P(lb))
          + (ea == null || eb == null ? '' : '; equity was ' + P(ea) + ' and ' + P(eb)) + '.',
        'إجمالي الالتزامات كان ' + P(a) + ' من إجمالي الأصول في ' + lab(first) + ' و ' + P(b) + ' في ' + lab(last)
          + (b - a === 0 ? '' : '، بفرق ' + sg(b - a, 1) + ' نقطة')
          + (la == null || lb == null ? '' : '، منها قروض طويلة الأجل ' + P(la) + ' و ' + P(lb))
          + (ea == null || eb == null ? '' : '؛ وحقوق الملكية ' + P(ea) + ' و ' + P(eb)) + '.',
        ['tl', 'lt_debt', 'teq', 'ta']);
      }
    }
    /* 9. the cash the statements produced: the direction is the sign of the figure, never a word
       of comfort */
    const cfs = cfPairs(M);
    const flows = cfs.filter((r) => r).length;
    if (flows) {
      const at = (i) => cfs[i - 1] || null;
      const sh = (v, i) => { const rv = V('rev', i); return (v == null || rv == null || rv === 0 ? null : (v / rv) * 100); };
      const c0 = at(1), c1 = at(last);
      if (c0 && c1) {
        const a = sh(c0.cfo, 1), b = sh(c1.cfo, last);
        say('Cash from operations was ' + fig(c0.cfo) + ' in ' + lab(1) + ' (' + P(a) + ' of revenue) and ' + fig(c1.cfo) + ' in ' + lab(last) + ' (' + P(b) + ' of revenue).',
          'النقد من الأنشطة التشغيلية كان ' + fig(c0.cfo) + ' في ' + lab(1) + '، أي ' + P(a) + ' من الإيرادات، و ' + fig(c1.cfo) + ' في ' + lab(last) + '، أي ' + P(b) + ' من الإيرادات.',
          ['np', 'ar', 'inventory', 'ap', 'cash_total']);
        const ia = sh(c0.cfi, 1), ib = sh(c1.cfi, last), fa = sh(c0.cff, 1), fb = sh(c1.cff, last);
        const dirEn = (v) => (v >= 0 ? 'brought in' : 'took out');
        const dirAr = (v) => (v >= 0 ? 'جابت' : 'طلّعت');
        say('Investing ' + dirEn(c1.cfi) + ' ' + fig(Math.abs(c1.cfi)) + ' in ' + lab(last) + ' (' + P(ib) + ' of revenue) and financing ' + dirEn(c1.cff) + ' ' + fig(Math.abs(c1.cff)) + ' (' + P(fb) + '), against investing ' + fig(Math.abs(c0.cfi)) + ' (' + P(ia) + ') and financing ' + fig(Math.abs(c0.cff)) + ' (' + P(fa) + ') in ' + lab(1) + '.',
          'الأنشطة الاستثمارية ' + dirAr(c1.cfi) + ' ' + fig(Math.abs(c1.cfi)) + ' في ' + lab(last) + ' بنسبة ' + P(ib) + ' من الإيرادات، والتمويلية ' + dirAr(c1.cff) + ' ' + fig(Math.abs(c1.cff)) + ' بنسبة ' + P(fb) + '، مقابل استثمارية ' + fig(Math.abs(c0.cfi)) + ' بنسبة ' + P(ia) + ' و تمويلية ' + fig(Math.abs(c0.cff)) + ' بنسبة ' + P(fa) + ' في ' + lab(1) + '.',
          ['ppe', 'lt_inv', 'st_debt', 'lt_debt']);
      }
      /* what the owners took out, summed over the periods the statement covers */
      let dist = null;
      for (const r of cfs) {
        if (!r) continue;
        const ln = (r.lines.financing || []).find((y) => y.key === 'distributions');
        if (ln) dist = (dist == null ? 0 : dist) + Math.abs(ln.value);
      }
      if (dist != null) {
        say('Distributions to owners came to ' + fig(dist) + ' over the ' + flows + ' periods with a cash-flow statement.',
          'توزيعات الملاك جملتها ' + fig(dist) + ' على ' + flows + ' فترات فيها قائمة تدفقات.', ['retained', 'np']);
      }
    }
    /* 10. the cash at the end of it */
    if (has('cash_total')) {
      const a = V('cash_total', first), b = V('cash_total', last);
      say('Cash stood at ' + fig(a) + ' in ' + lab(first) + ' and ' + fig(b) + ' in ' + lab(last) + '.',
        'النقدية كانت ' + fig(a) + ' في ' + lab(first) + ' و ' + fig(b) + ' في ' + lab(last) + '.', ['cash_total']);
    }
    if (!paras.length) return null;
    return { paras: paras };
  }

  function build(M, R, findings) {
    const S_ = (typeof App !== 'undefined' && App.state) ? App.state : {};
    const fl = S_.filters || {};
    const filt = [];
    if (fl.from || fl.to) filt.push(`${fl.from || '…'} → ${fl.to || '…'}`);
    if (fl.period && fl.period !== 'all') filt.push(String(fl.period));
    const periods = ((M && M.periods) || []).map((x) => x.label).filter(Boolean);
    return {
      meta: {
        company: S_.company || '',
        period: periods.join(' · '),
        from: (M && M.periods && M.periods.length && M.periods[0].from) || '',
        to: (M && M.periods && M.periods.length && M.periods[M.periods.length - 1].to) || '',
        issued: (() => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; })(),
        filters: filt.length ? filt.join(' · ') : L('none', 'مفيش'),
        source: ((S_.table && S_.table.odoo) ? L('Odoo', 'أودو') : L('workbook', 'ملف إكسل'))
      },
      commentary: commentary(M, R),
      exec: execSummary(R, findings || []),
      charts: charts(M, R),
      check: balanceCheck(M),
      source: sourceLines(M),
      tables: [tableBlock(R, 'is'), ebitdaBuild(M, R), tableBlock(R, 'bs'), ratioBlock(R), definitionsBlock(R), vertical(M, R), cashBridge(M, R)].filter(Boolean),
      horizontal: horizontal(M, R),
      basis: basisLines(M, R),
      contents: contents(M),
      movements: movements(M, R),
      verdicts: verdicts(M, R, findings || []),
      recommendations: recommendations(M, R, findings || [])
    };
  }

  return { build };
})();

window.REP = REP;
