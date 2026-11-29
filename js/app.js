// Interfaccia della pagina portafoglio. avvia(contenitore, dati, righePrezzi, strumenti, {oggi}) disegna tutto in "contenitore".
// Usa le funzioni di calc.js. Nessun dato esce dal browser.
(function (g) {
  const fmt = (n, d = 2) => (n == null || isNaN(n) ? '—' : n.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }));
  const eur = n => fmt(n) + ' €';
  const segno = n => (n >= 0 ? '+' : '') + fmt(n) + ' €';
  const pct = (x, d = 1) => (x == null ? '—' : (x >= 0 ? '+' : '') + fmt(x * 100, d) + '%');
  const quota = (x, d = 1) => (x == null ? '—' : fmt(x * 100, d) + '%');
  const cls = n => (n == null ? '' : n >= 0 ? 'pos' : 'neg');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dataIt = d => (d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '');
  const ggmm = d => (d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '');
  const nomeMese = m => new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1).toLocaleDateString('it-IT', { month: 'short', year: '2-digit' });
  const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
  const iniziali = s => String(s || '?').replace(/[^A-Za-zÀ-ú0-9 ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  const ETICHETTE = { acquisto: 'Acquisto', vendita: 'Vendita', rimborso: 'Rimborso', cedola: 'Cedola', provento: 'Premio certificato',
    versamento: 'Versamento', prelievo: 'Prelievo', bollo: 'Bollo', imposta: 'Imposta', commissione: 'Commissione', trasferimento: 'Trasferimento titoli' };
  const FILTRI = [['tutti', 'Tutti'], ['versamento', 'Versamenti'], ['prelievo', 'Prelievi'], ['acquisto', 'Acquisti'], ['vendita', 'Vendite'],
    ['cedola', 'Cedole e premi'], ['rimborso', 'Rimborsi'], ['bollo', 'Bollo'], ['imposta', 'Imposte']];
  // Blocchi del patrimonio: colore fisso per blocco (s1-s3 della tavolozza), la liquidità in grigio neutro.
  const BLOCCHI = { fineco: { nome: 'Fineco', col: 's1' }, beni: { nome: 'Beni reali', col: 's2' }, previdenza: { nome: 'Previdenza', col: 's3' }, liquidita: { nome: 'Liquidità', col: 's0' } };
  const VISTE = { tutto: 'Tutto', fineco: 'Fineco', beni: 'Beni reali', previdenza: 'Previdenza' };
  const PERIODI = [['6', '6M'], ['ytd', 'YTD'], ['12', '1A'], ['36', '3A'], ['99', 'MAX']];

  // Mappa a blocchi (treemap "squarified"): rettangoli il più possibile quadrati, area proporzionale al valore.
  function squarify(voci, W, H) {
    const out = []; let x = 0, y = 0, w = W, h = H, riga = [];
    const tot = voci.reduce((a, v) => a + v.valore, 0) || 1; const resto = voci.map(v => ({ ...v, a: v.valore / tot * W * H }));
    const peggiore = (r, lato) => { const s = r.reduce((a, v) => a + v.a, 0), mx = Math.max(...r.map(v => v.a)), mn = Math.min(...r.map(v => v.a)); return Math.max(lato * lato * mx / (s * s), s * s / (lato * lato * mn)); };
    const posa = r => { const s = r.reduce((a, v) => a + v.a, 0);
      if (w >= h) { const rw = s / h; let yy = y; r.forEach(v => { out.push({ ...v, x, y: yy, w: rw, h: v.a / rw }); yy += v.a / rw; }); x += rw; w -= rw; }
      else { const rh = s / w; let xx = x; r.forEach(v => { out.push({ ...v, x: xx, y, w: v.a / rh, h: rh }); xx += v.a / rh; }); y += rh; h -= rh; } };
    while (resto.length) { const lato = Math.min(w, h), v = resto[0];
      if (!riga.length || peggiore([...riga, v], lato) <= peggiore(riga, lato)) { riga.push(v); resto.shift(); } else { posa(riga); riga = []; } }
    if (riga.length) posa(riga);
    return out;
  }

  function avvia(contenitore, dati, righePz, strumenti, opz) {
    opz = opz || {};
    const pz = indicizzaPrezzi(righePz || []);
    const oggi = opz.oggi || (righePz || []).reduce((a, r) => (r.data_fonte > a ? r.data_fonte : a), '') || new Date().toISOString().slice(0, 10);
    const meseOra = oggi.slice(0, 7), anno = +oggi.slice(0, 4);
    const st = k => strumenti[k] || { nome: k, isin: '', classe: 'Altro', descrizione: '', caratteristiche: [] };
    const conFuori = !!dati.fuoriFineco && (dati.fuori || []).length > 0;
    const catFuori = k => (st(k).classe === 'Previdenza' ? 'previdenza' : 'beni');
    const codFuori = conFuori ? dati.fuori.map(f => f.codice) : [];
    const codBeni = codFuori.filter(k => catFuori(k) === 'beni'), codPrev = codFuori.filter(k => catFuori(k) === 'previdenza');
    const serieF = serieMensile(dati, pz, { finoA: meseOra });
    const serieB = codBeni.length ? serieMensile(dati, pz, { fuori: true, soloFuori: true, codiciFuori: codBeni, finoA: meseOra }) : [];
    // Fondo pensione: senza i versamenti non si può calcolare il rendimento, quindi ogni variazione conta come versamento.
    const serieP = codPrev.length ? senzaRendimento(serieMensile(dati, pz, { fuori: true, soloFuori: true, codiciFuori: codPrev, finoA: meseOra })) : [];
    const SERIE = { fineco: serieF, beni: serieB, previdenza: serieP, tutto: conFuori ? sommaSerie(serieF, serieB, serieP) : serieF };
    const viste = conFuori ? ['tutto', 'fineco', ...(codBeni.length ? ['beni'] : []), ...(codPrev.length ? ['previdenza'] : [])] : ['fineco'];
    const pmcIni = (dati.comunicati || []).filter(c => c.tipo === 'pmc_iniziale');
    const pmc = {}; posizioni(dati.movimenti || [], pmcIni, oggi).forEach(p => (pmc[p.codice] = p));
    const ultimo = serieF[serieF.length - 1] || { q: {}, liq: 0 };
    const stato = { vista: viste[0], periodo: '99', filtroMov: 'tutti', opStr: '', opAnno: '' };
    const inVista = b => stato.vista === 'tutto' || stato.vista === b || (stato.vista === 'fineco' && b === 'liquidita');

    // Prezzo corrente di una posizione: archivio prezzi, altrimenti ultimo prezzo dello storico Excel.
    const prezzoCorrente = k => {
      const p = prezzoA(pz, k, meseOra); if (p) return p;
      const s = (dati.storico || []).filter(r => r.codice === k && r.prezzo).sort((a, b) => a.mese.localeCompare(b.mese)).pop();
      return s ? { prezzo: s.prezzo, dataFonte: s.mese + '-28', vecchio: true, daExcel: true } : null;
    };
    const righePos = Object.entries(ultimo.q || {}).filter(([, q]) => q > 1e-9).map(([k, q]) => {
      const p = prezzoCorrente(k); const val = p ? valorePosizione(k, q, p.prezzo) : null; const m = pmc[k];
      const costo = m ? valorePosizione(k, q, m.pmc) : null;
      return { k, blocco: 'fineco', nome: st(k).nome, tipo: st(k).classe, q, p, val, pmc: m ? m.pmc : null, pmcComunicato: pmcIni.some(c => c.codice === k), gain: val != null && costo != null ? val - costo : null, costo };
    }).sort((a, b) => (b.val || 0) - (a.val || 0));
    const rigaLiq = { k: 'LIQUIDITA', blocco: 'liquidita', nome: 'Liquidità', tipo: 'Liquidità', val: ultimo.liq || 0 };

    // Beni fuori Fineco: ultima riga Excel valorizzata di ogni bene (le colonne dei mesi futuri vuote non contano) + comunicati.
    const righeFuori = (() => {
      if (!conFuori) return [];
      const sto = dati.storico || [];
      const ultimaRiga = k => sto.filter(r => r.codice === k && (r.valore || 0) !== 0).sort((a, b) => a.mese.localeCompare(b.mese)).pop() || {};
      // Valore di ingresso: quanto valeva il bene il primo mese in cui compare (oro già posseduto, regali), più gli acquisti comunicati dopo.
      const primaRiga = k => sto.filter(r => r.codice === k && (r.valore || 0) !== 0).sort((a, b) => a.mese.localeCompare(b.mese))[0] || {};
      const oro = prezzoCorrente('ORO_G');
      return (dati.fuori || []).map(f => {
        const k = f.codice; const rs = ultimaRiga(k); const ultimoSto = rs.mese;
        let q = rs.quantita, p = null, v = rs.valore, nota = '';
        (dati.comunicati || []).filter(c => c.codice === k && c.tipo === 'quantita_fuori').forEach(c => (q = (q || 0) + (c.quantita || 0)));
        if (catFuori(k) === 'previdenza') { const c = (dati.comunicati || []).filter(c => c.codice === k && c.tipo === 'valore_fuori').sort((a, b) => a.data.localeCompare(b.data)).pop(); if (c) { v = c.importo; nota = 'estratto del ' + dataIt(c.data); } else nota = ultimoSto ? 'valore di ' + nomeMese(ultimoSto) : ''; q = null; }
        else if (k === 'PESOS_G') { const pOro = sto.filter(r => r.codice === 'ORO_G' && r.mese === ultimoSto && r.prezzo)[0] || ultimaRiga('ORO_G'); q = pOro && pOro.prezzo ? rs.valore / pOro.prezzo : null; p = oro; v = q != null && oro ? q * oro.prezzo : v; }
        else { p = prezzoCorrente(k); v = q != null && p ? q * p.prezzo : v; }
        const uq = k === 'ORO_G' || k === 'PESOS_G' ? ' g' : q != null ? ' pz' : '';
        const pr = primaRiga(k), carico = catFuori(k) === 'beni' && pr.valore ? pr.valore + (dati.comunicati || []).filter(c => c.codice === k && c.tipo === 'quantita_fuori').reduce((a, c) => a + (c.importo || 0), 0) : null;
        return { k, blocco: catFuori(k), nome: st(k).nome, carico, ingresso: pr.mese, gain: carico != null && v ? v - carico : null, tipo: catFuori(k) === 'previdenza' ? 'Fondo pensione' : /^ORO|PESOS/.test(k) ? 'Oro' : 'Monete', q, uq, p, val: v || 0, nota };
      }).sort((a, b) => b.val - a.val);
    })();
    const righeVista = () => [...righePos, rigaLiq, ...righeFuori].filter(r => inVista(r.blocco));
    const serieVista = () => SERIE[stato.vista];

    contenitore.innerHTML = `
      <header class="eroe">
        <div class="eroe-sx">
          <div class="ident"><span class="avatar" aria-hidden="true">${esc(iniziali(dati.persona && dati.persona.etichetta))}</span>
            <div><h1>Portafoglio di <strong>${esc(dati.persona && dati.persona.etichetta)}</strong></h1><div class="sub">🔒 Sola lettura · aggiornato al ${dataIt(oggi)}</div></div></div>
          ${viste.length > 1 ? `<div class="viste" id="vista" role="group" aria-label="Cosa vedere">${viste.map(v => `<button data-vista="${v}" aria-pressed="${v === stato.vista}">${VISTE[v]}</button>`).join('')}</div>` : ''}
          <div class="stats" id="kpis"></div>
        </div>
        <div class="eroe-dx"><div class="mappa" id="mappa" role="img" aria-label="Peso di ogni posizione"></div><div class="mappa-legenda" id="mappaleg"></div></div>
      </header>
      <nav class="schede" role="tablist">${[['panoramica', 'Panoramica'], ['operazioni', 'Operazioni'], ['movimenti', 'Movimenti conto'], ['costi', 'Costi e tasse'], ['rendimenti', 'Rendimenti']]
        .map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${k === 'panoramica'}">${l}</button>`).join('')}</nav>
      <section data-sez="panoramica">
        <div class="patrimonio">
          <div class="occhiello" id="etvista"></div>
          <div class="cifra"><span class="grande num" id="totale"></span><span class="num" id="guadagno"></span><span class="num" id="ytd"></span></div>
          <div class="griglia-pat">
            <div class="riquadro"><div class="riga-titolo"><div class="legenda"><span><i class="l-val"></i>Andamento</span><span><i class="l-ver"></i>Soldi versati</span></div>
              <div class="chips periodi" id="periodo">${PERIODI.map(([k, l]) => `<button class="chip" data-r="${k}" aria-pressed="${k === stato.periodo}">${l}</button>`).join('')}</div></div>
              <div id="grafico"></div><p class="nota" id="hover">Passa sopra il grafico per vedere il valore di fine mese.</p></div>
            <div class="riquadro evidenza"><div class="occhiello">In evidenza</div><div id="evidenza"></div></div>
          </div>
        </div>
        <div class="riquadro"><h2>Ripartizione</h2><div class="ripartizione"><div id="ciambella"></div><div id="barre"></div></div></div>
        <div class="riquadro scorre" id="g-titoli"><h2>Composizione</h2><div class="sub" id="nposizioni"></div>
          <h3 class="gruppo">Titoli</h3><table><thead><tr><th>Nome</th><th>Tipo</th><th class="r">Quote · medio</th><th class="r">Prezzo</th><th class="r">Valore di mercato</th><th class="r">Peso</th></tr></thead><tbody id="postab"></tbody></table>
          <div id="g-fuori"></div>
          <p class="nota">Il prezzo medio di carico è quanto è stato pagato in media per ogni quota, commissioni comprese. Clicca uno strumento per il dettaglio.</p></div>
        <div class="riquadro scorre" id="chiusi" hidden><h2>Titoli chiusi</h2><table><thead><tr><th>Strumento</th><th>Periodo</th><th class="r">Risultato</th></tr></thead><tbody id="chiusitab"></tbody></table>
          <p class="nota">Strumenti venduti o rimborsati. Il risultato comprende cedole e premi incassati. Clicca per il dettaglio.</p></div></section>
      <section data-sez="operazioni" hidden>
        <div class="filtri"><label>Strumento <select id="opstr"></select></label><label>Anno <select id="opanno"></select></label></div>
        <div class="riquadro scorre"><table><thead><tr><th>Data</th><th>Operazione</th><th>Strumento</th><th class="r">Quantità</th><th class="r">Prezzo</th><th class="r">Commissioni</th><th class="r">Totale</th><th class="r">Guadagno realizzato</th></tr></thead><tbody id="optab"></tbody></table></div>
        <p class="nota">Il guadagno realizzato è l'incasso della vendita meno il prezzo medio delle quote vendute. L'imposta, quando c'è, è quella addebitata da Fineco.</p></section>
      <section data-sez="movimenti" hidden><div class="chips" id="movfiltri"></div>
        <div class="riquadro scorre"><table><thead><tr><th>Data</th><th>Tipo</th><th>Descrizione</th><th class="r">Importo</th><th>Fonte</th></tr></thead><tbody id="movtab"></tbody></table></div>
        <p class="nota">"Contabile" = letto dal documento Fineco. "Comunicato" = inserito a mano (bollo, imposte, versamenti).</p></section>
      <section data-sez="costi" hidden><div class="kpis" id="costikpi"></div>
        <div class="riquadro scorre"><h2>Per anno</h2><table><thead><tr><th>Anno</th><th class="r">Commissioni</th><th class="r">Imposta di bollo</th><th class="r">Imposte sui guadagni</th><th class="r">Ritenute su cedole</th><th class="r">Totale</th></tr></thead><tbody id="costitab"></tbody></table></div></section>
      <section data-sez="rendimenti" hidden><div class="kpis" id="rendkpi"></div>
        <div class="riquadro scorre"><h2>Mese per mese</h2><div class="sub" id="calvista"></div><div id="calendario"></div>
          <p class="nota">Ogni cella è il rendimento del mese, senza contare versamenti e prelievi. Verde = mese positivo, rosso = negativo; più il colore è intenso, più il mese è stato forte.</p></div>
        <div class="riquadro scorre"><h2>Rendimenti per anno</h2><table><thead id="rendhead"></thead><tbody id="rendtab"></tbody></table>
        <p class="nota">Rendimento "tempo-ponderato": versamenti e prelievi non contano come guadagno, come per i fondi. L'anno in corso è calcolato fino all'ultimo mese disponibile.${codPrev.length ? ' Il fondo pensione non entra nel rendimento: senza i versamenti non si può separare il guadagno dai contributi.' : ''}</p></div></section>
      <aside class="pannello" id="pannello" aria-hidden="true"><button class="chiudi" id="chiudi">Chiudi</button><div id="pcontenuto"></div></aside>`;
    const $ = s => contenitore.querySelector(s);
    const stat = (e, v, sub = '', c = '') => `<div class="stat"><div class="etichetta">${e}</div><div class="v num ${c}">${v}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;

    function aggiorna() {
      const s = serieVista(), u = s[s.length - 1], righe = righeVista(), tot = righe.reduce((a, r) => a + Math.max(0, r.val || 0), 0);
      const neutra = stato.vista === 'previdenza';
      const tw = twrAnnuo(s), mw = mwrAnnuo(s);
      const rend = (r, sub) => (neutra ? ['—', 'senza i versamenti non si calcola'] : r.annuo != null ? [pct(r.annuo), sub] : [pct(r.totale), 'dall\'inizio, meno di un anno']);
      const [twv, tws] = rend(tw, 'degli investimenti'), [mwv, mws] = rend(mw, 'con i tuoi versamenti');
      const pesoBlocco = b => { const v = [...righePos, rigaLiq, ...righeFuori].filter(r => r.blocco === b).reduce((a, r) => a + (r.val || 0), 0); return [v, inVista(b) && tot > 0 ? quota(v / tot) + ' del portafoglio' : 'non incluso']; };
      const [lv, ls] = pesoBlocco('liquidita');
      const cedole = (dati.movimenti || []).filter(m => (m.tipo === 'cedola' || m.tipo === 'provento') && m.data.startsWith(String(anno))).reduce((a, m) => a + (m.importo || 0), 0);
      const nPos = righe.filter(r => r.blocco !== 'liquidita').length;
      $('#kpis').innerHTML = [stat('Posizioni', nPos), stat('MWR annuo', mwv, mws, neutra ? '' : cls(mw.annuo != null ? mw.annuo : mw.totale)),
        stat('TWR annuo', twv, tws, neutra ? '' : cls(tw.annuo != null ? tw.annuo : tw.totale)), stat('Liquidità', eur(lv), ls),
        ...(conFuori ? [codBeni.length ? stat('Beni reali', eur(pesoBlocco('beni')[0]), pesoBlocco('beni')[1]) : '', codPrev.length ? stat('Previdenza', eur(pesoBlocco('previdenza')[0]), pesoBlocco('previdenza')[1]) : '']
          : [stat('Cedole e premi ' + anno, eur(cedole)), stat('Soldi versati', u && u.versato > 0 ? eur(u.versato) : '—')])].join('');
      $('#etvista').textContent = 'Patrimonio · ' + (conFuori ? VISTE[stato.vista] : 'Fineco');
      const [intero, dec] = u ? fmt(u.valore).split(',') : ['—', ''];
      $('#totale').innerHTML = u ? `${intero}<small>,${dec} €</small>` : '—';
      const versato = u && u.versato > 0 ? u.versato : null, guad = versato ? u.valore - versato : null;
      $('#guadagno').innerHTML = guad != null && !neutra ? `<span class="${cls(guad)}">${segno(guad)}</span> <span class="sub">guadagno su ${eur(versato)} versati</span>` : '';
      const r = neutra ? null : rendimentoTWR(s, (anno - 1) + '-12', meseOra);
      $('#ytd').innerHTML = neutra ? '' : `<span class="${cls(r)}">${pct(r)}</span> <span class="sub">da inizio ${anno}</span>`;
      mappa(righe, tot); grafico(); evidenza(righe, tot); ripartizione(righe, tot); composizione(righe, tot); tabRendimenti();
    }

    function mappa(righe, tot) {
      const box = $('#mappa'), W = box.clientWidth || 560, H = box.clientHeight || 330;
      const voci = righe.filter(r => r.val > 0).map(r => ({ r, valore: r.val }));
      box.innerHTML = squarify(voci, W, H).map(t => {
        const p = t.valore / tot, grande = t.w > 150 && t.h > 110, medio = t.w > 64 && t.h > 44, piccolo = t.w > 26 && t.h > 22;
        return `<div class="tessera ${BLOCCHI[t.r.blocco].col}" style="left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px" title="${esc(t.r.nome)} · ${eur(t.valore)} · ${quota(p)}">
          ${medio ? `<div class="t-nome">${esc(t.r.nome)}</div>${grande ? `<div class="t-val num">${eur(t.valore)}</div>` : ''}<div class="t-pct ${grande ? 'xl' : ''}">${quota(p)}</div>` : piccolo ? `<div class="t-ini">${esc(iniziali(t.r.nome))}</div>` : ''}</div>`;
      }).join('');
      const perBlocco = {}; righe.forEach(r => (perBlocco[r.blocco] = (perBlocco[r.blocco] || 0) + Math.max(0, r.val || 0)));
      $('#mappaleg').innerHTML = Object.entries(perBlocco).filter(([, v]) => v > 0).map(([b, v]) => `<span><i class="${BLOCCHI[b].col}"></i>${BLOCCHI[b].nome} <strong class="num">${quota(v / tot)}</strong></span>`).join('');
    }

    function grafico() {
      const tutta = serieVista().filter(x => x.valore > 0);
      const n = stato.periodo === 'ytd' ? tutta.filter(x => x.mese >= (anno - 1) + '-12').length : Math.min(+stato.periodo + 1, tutta.length);
      const dati_ = tutta.slice(-Math.max(n, 2));
      const box = $('#grafico'); if (dati_.length < 2) { box.innerHTML = '<p class="nota">Storico non ancora sufficiente per il grafico.</p>'; return; }
      const W = 980, H = 300, L = 64, R = 14, T = 14, B = 30;
      const tutti = dati_.flatMap(m => [m.valore, m.versato || m.valore]); let lo = Math.min(...tutti), hi = Math.max(...tutti);
      const passo = Math.pow(10, Math.floor(Math.log10(hi - lo || 1))) / 2; lo = Math.floor(lo / passo) * passo; hi = Math.ceil(hi / passo) * passo || 1;
      const x = i => L + (W - L - R) * i / (dati_.length - 1), y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo || 1));
      let gr = ''; for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4; gr += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="g-linea"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v / 1000, 1)}k</text>`; }
      let xl = ''; const ogni = Math.ceil(dati_.length / 6); dati_.forEach((m, i) => { if (i % ogni === 0 || i === dati_.length - 1) xl += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${nomeMese(m.mese)}</text>`; });
      const path = f => dati_.map((m, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(f(m)).toFixed(1)}`).join('');
      const last = dati_.length - 1;
      box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Andamento del patrimonio">${gr}${xl}
        <path d="${path(m => m.valore)}L${x(last)},${H - B}L${L},${H - B}Z" class="g-area"/>
        <path d="${path(m => m.versato || m.valore)}" class="g-versato"/><path d="${path(m => m.valore)}" class="g-valore"/>
        <line id="hl" x1="0" x2="0" y1="${T}" y2="${H - B}" class="g-hl" opacity="0"/><circle id="hp" r="5" class="g-punto" cx="${x(last)}" cy="${y(dati_[last].valore)}"/>
        <rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent" id="hit"/></svg>`;
      const svg = box.querySelector('svg'), hl = box.querySelector('#hl'), hp = box.querySelector('#hp');
      const mostra = e => { const r = svg.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width * W;
        const i = Math.max(0, Math.min(last, Math.round((px - L) / (W - L - R) * last))); hl.setAttribute('x1', x(i)); hl.setAttribute('x2', x(i)); hl.setAttribute('opacity', .35);
        hp.setAttribute('cx', x(i)); hp.setAttribute('cy', y(dati_[i].valore));
        const m = dati_[i]; $('#hover').innerHTML = `<strong>${nomeMese(m.mese)}</strong> · valore <span class="num">${eur(m.valore)}</span>${m.versato ? ` · versati <span class="num">${eur(m.versato)}</span>` : ''}`; };
      box.querySelector('#hit').addEventListener('pointermove', mostra); box.querySelector('#hit').addEventListener('pointerdown', mostra);
    }

    function evidenza(righe, tot) {
      const tit = righe.filter(r => r.blocco !== 'liquidita' && r.val > 0);
      const pesante = tit.slice().sort((a, b) => b.val - a.val)[0];
      const conPL = tit.filter(r => r.gain != null && r.costo > 0).map(r => ({ ...r, plp: r.gain / r.costo })).sort((a, b) => b.plp - a.plp);
      const voce = (e, r, v, c = '') => r ? `<div class="voce"><span class="avatar mini ${BLOCCHI[r.blocco].col}" aria-hidden="true">${esc(iniziali(r.nome))}</span><div class="voce-t"><div class="etichetta">${e}</div><div>${esc(r.nome)}</div></div><div class="num ${c}"><strong>${v}</strong></div></div>` : '';
      $('#evidenza').innerHTML = voce('Peso maggiore', pesante, pesante ? quota(pesante.val / tot) : '') +
        (conPL.length ? voce('Miglior risultato', conPL[0], pct(conPL[0].plp), cls(conPL[0].plp)) : '') +
        (conPL.length > 1 ? voce('Peggior risultato', conPL[conPL.length - 1], pct(conPL[conPL.length - 1].plp), cls(conPL[conPL.length - 1].plp)) : '') ||
        '<p class="nota">Nessuna posizione da mettere in evidenza.</p>';
    }

    // Ciambella e barre: per blocco se la vista ne contiene più d'uno, altrimenti per tipo di strumento.
    function ripartizione(righe, tot) {
      const blocchiIn = [...new Set(righe.filter(r => r.val > 0).map(r => r.blocco === 'liquidita' ? 'fineco' : r.blocco))];
      const perTipo = blocchiIn.length <= 1;
      const ordineTipi = [...new Set([...righePos, rigaLiq, ...righeFuori].map(r => r.tipo))].sort();
      const colTipo = t => (t === 'Liquidità' ? 's0' : ['s1', 's2', 's3', 's4', 's5', 's6'][ordineTipi.filter(x => x !== 'Liquidità').indexOf(t) % 6]);
      const gruppi = {};
      righe.filter(r => r.val > 0).forEach(r => { const k = perTipo ? r.tipo : r.blocco === 'liquidita' ? 'fineco' : r.blocco;
        const gq = gruppi[k] || (gruppi[k] = { nome: perTipo ? k : BLOCCHI[k].nome, col: perTipo ? colTipo(k) : BLOCCHI[k].col, valore: 0, sotto: {} });
        gq.valore += r.val; gq.sotto[r.tipo] = (gq.sotto[r.tipo] || 0) + r.val; });
      const lista = Object.values(gruppi).sort((a, b) => b.valore - a.valore);
      const R = 80, C = 2 * Math.PI * R, gap = lista.length > 1 ? 3 : 0; let off = 0;
      $('#ciambella').innerHTML = `<svg viewBox="0 0 200 200" width="220" height="220" role="img" aria-label="Ripartizione del patrimonio"><circle cx="100" cy="100" r="${R}" class="c-fondo"/>
        ${lista.map(gq => { const l = gq.valore / tot * C; const s = `<circle cx="100" cy="100" r="${R}" class="c-arco ${gq.col}" stroke-dasharray="${Math.max(l - gap, 0.5)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 100 100)"><title>${esc(gq.nome)} ${quota(gq.valore / tot)}</title></circle>`; off += l; return s; }).join('')}
        <text x="100" y="92" text-anchor="middle" class="c-et">Patrimonio</text><text x="100" y="116" text-anchor="middle" class="c-tot">${fmt(tot / 1000, tot >= 1e5 ? 0 : 1)}k €</text></svg>`;
      $('#barre').innerHTML = lista.map(gq => {
        const sotto = Object.entries(gq.sotto).sort((a, b) => b[1] - a[1]);
        return `<div class="barra-r"><div class="barra-t"><span><i class="${gq.col}"></i><strong>${esc(gq.nome)}</strong> <span class="sub">${quota(gq.valore / tot)}</span></span><span class="num"><strong>${eur(gq.valore)}</strong></span></div>
          <div class="barra-s"><span class="${gq.col}" style="width:${gq.valore / tot * 100}%"></span></div>
          ${!perTipo && sotto.length > 1 ? `<div class="sub">${sotto.map(([t, v]) => `${esc(t)} ${quota(v / gq.valore)}`).join(' · ')}</div>` : ''}</div>`;
      }).join('');
    }

    function composizione(righe, tot) {
      const peso = v => (tot > 0 ? quota(Math.max(0, v || 0) / tot) : '—');
      const conF = inVista('fineco');
      $('#nposizioni').textContent = righe.filter(r => r.blocco !== 'liquidita').length + ' posizioni';
      $('#postab').closest('table').hidden = !conF; contenitore.querySelector('#g-titoli h3.gruppo').hidden = !conF;
      $('#postab').innerHTML = !conF ? '' : righePos.map(r => `<tr class="cliccabile" tabindex="0" data-codice="${esc(r.k)}">
        <td><div class="nome-c"><span class="avatar mini s1" aria-hidden="true">${esc(iniziali(r.nome))}</span><div><strong>${esc(r.nome)}</strong><div class="sub">${esc(st(r.k).isin || r.k)}</div></div></div></td>
        <td class="pc"><span class="tag">${esc(r.tipo)}</span></td>
        <td class="r num pc">${fmt(r.q, eNominale(r.k) ? 0 : (r.q % 1 ? 3 : 0))}${eNominale(r.k) ? ' nom.' : ''}<div class="sub">${r.pmc != null ? '× ' + fmt(r.pmc) : '—'}${r.pmc != null && !r.pmcComunicato ? ' · da contabili' : ''}</div></td>
        <td class="r num pc">${r.p ? fmt(r.p.prezzo) : '—'}${r.p && r.p.vecchio ? `<div class="sub avviso">prezzo del ${ggmm(r.p.dataFonte)}</div>` : ''}</td>
        <td class="r num"><strong>${eur(r.val)}</strong>${r.gain != null ? `<div class="sub ${cls(r.gain)}">${segno(r.gain)} (${pct(r.gain / r.costo, 2)})</div>` : ''}</td>
        <td class="r num">${peso(r.val)}</td></tr>`).join('') +
        `<tr><td><div class="nome-c"><span class="avatar mini s0" aria-hidden="true">€</span><div><strong>Liquidità</strong><div class="sub">sul conto Fineco</div></div></div></td><td class="pc"><span class="tag">Liquidità</span></td><td class="pc"></td><td class="pc"></td><td class="r num"><strong>${eur(rigaLiq.val)}</strong></td><td class="r num">${peso(rigaLiq.val)}</td></tr>`;
      const gruppo = (b, titolo, col3) => { const rr = righeFuori.filter(r => r.blocco === b); if (!rr.length || !inVista(b)) return '';
        return `<h3 class="gruppo">${titolo}</h3><table><thead><tr><th>Nome</th><th>Categoria</th><th class="r">${col3}</th>${b === 'beni' ? '<th class="r">Valore di ingresso</th>' : ''}<th class="r">Valore di mercato</th><th class="r">Peso</th></tr></thead><tbody id="${b}tab">
          ${rr.map(r => `<tr><td><div class="nome-c"><span class="avatar mini ${BLOCCHI[b].col}" aria-hidden="true">${esc(iniziali(r.nome))}</span><div><strong>${esc(r.nome)}</strong>${r.nota ? `<div class="sub">${esc(r.nota)}</div>` : ''}</div></div></td>
            <td class="pc"><span class="tag">${esc(r.tipo)}</span></td>
            <td class="r num${b === 'previdenza' ? ' pc' : ''}">${b === 'previdenza' ? '—' : `${r.q != null ? fmt(r.q, r.q % 1 ? 1 : 0) + r.uq : '—'}<div class="sub">${r.p ? '× ' + fmt(r.p.prezzo) : ''}${r.p && r.p.vecchio ? ` <span class="avviso">del ${ggmm(r.p.dataFonte)}</span>` : ''}</div>`}</td>
            ${b === 'beni' ? `<td class="r num pc">${r.carico != null ? eur(r.carico) + `<div class="sub">${nomeMese(r.ingresso)}</div>` : '—'}</td>` : ''}
            <td class="r num"><strong>${eur(r.val)}</strong>${r.gain != null ? `<div class="sub ${cls(r.gain)}">${segno(r.gain)} (${pct(r.gain / r.carico, 2)})</div>` : ''}</td><td class="r num">${peso(r.val)}</td></tr>`).join('')}</tbody></table>`; };
      $('#g-fuori').innerHTML = gruppo('beni', 'Beni reali', 'Quantità · prezzo') + gruppo('previdenza', 'Previdenza', '') +
        (righeFuori.length && (inVista('beni') || inVista('previdenza')) ? '<p class="nota">Oro e monete al prezzo Denaro di Confinvest (quanto si incasserebbe vendendo). Il valore di ingresso è quanto valeva il bene quando è entrato nel portafoglio: per i beni già posseduti o ricevuti in regalo il prezzo d\'acquisto non si conosce, quindi il guadagno si misura da quel momento. Il fondo pensione si aggiorna quando arriva l\'estratto.</p>' : '');
      $('#chiusi').hidden = !conF || !$('#chiusitab').children.length;
    }

    // Quanto ha reso lo strumento: dall'inizio, anno per anno, cedole e premi incassati.
    function bloccoRendimento(rs) {
      const i = rs.inizio, kpi = (e, v, c = '') => `<div class="kpi"><div class="etichetta">${e}</div><div class="v num ${c}">${v}</div></div>`;
      return `<h4>Dall'inizio</h4><div class="kpis">${kpi('Investito', eur(i.investito))}${kpi(rs.chiuso ? 'Incassato' : 'Valore oggi', rs.chiuso ? eur(i.incassi) : eur(i.valore))}
          ${kpi('Cedole e premi', eur(i.cedole))}${i.incompleto ? kpi('Risultato', 'da verificare') : kpi('Risultato', i.totale != null ? segno(i.totale) + `<div class="sub">${pct(i.pct)}</div>` : '—', cls(i.totale))}</div>
        ${i.incompleto ? '<p class="nota avviso">Risultato da verificare: mancano alcune contabili, quindi i numeri non sono affidabili.</p>' : ''}
        <h4>Anno per anno</h4><div class="scorre"><table><thead><tr><th>Anno</th><th class="r">Prezzo</th><th class="r">Cedole</th><th class="r">Totale</th><th class="r">%</th></tr></thead><tbody>
        ${rs.anni.map(a => `<tr><td>${a.anno}${a.incompleto ? ' ⚠' : ''}${a.anno === anno && !rs.chiuso ? ' <span class="sub">(in corso)</span>' : a.parziale ? ' <span class="sub">(parziale)</span>' : ''}</td>
          <td class="r num ${a.incompleto ? '' : cls(a.prezzo)}">${a.prezzo != null && !a.incompleto ? segno(a.prezzo) : '—'}</td><td class="r num">${a.cedole ? segno(a.cedole) : '—'}</td>
          <td class="r num ${a.incompleto ? '' : cls(a.totale)}"><strong>${a.totale != null && !a.incompleto ? segno(a.totale) : '—'}</strong></td><td class="r num ${a.incompleto ? '' : cls(a.pct)}">${a.incompleto ? '—' : pct(a.pct)}</td></tr>`).join('')}</tbody></table></div>
        <p class="nota">La percentuale dell'anno è calcolata sul capitale mediamente investito: un acquisto di novembre pesa meno di uno di gennaio.</p>
        <h4>Cedole e premi</h4>${rs.cedole.length ? `<div class="scorre"><table><tbody>${rs.cedole.map(c => `<tr><td>${dataIt(c.data)}</td><td>${ETICHETTE[c.tipo]}</td><td class="r num">${eur(c.importo)}</td></tr>`).join('')}</tbody></table></div>`
          : '<p class="nota">Nessuna cedola o provento.</p>'}`;
    }

    function tabChiusi() {
      const meseAnno = d => d.slice(5, 7) + '/' + d.slice(0, 4);
      const righe = titoliChiusi(dati, serieF).map(k => {
        const rs = rendimentoStrumento(dati, serieF, pz, k, oggi), mv = (dati.movimenti || []).filter(m => m.codice === k).map(m => m.data).sort();
        return `<tr class="cliccabile" tabindex="0" data-codice="${esc(k)}"><td><strong>${esc(k)}</strong><div class="sub">${esc(st(k).nome)}</div></td>
          <td>${meseAnno(mv[0])} – ${meseAnno(mv[mv.length - 1])}</td>
          <td class="r num ${rs.inizio.incompleto ? '' : cls(rs.inizio.totale)}">${rs.inizio.incompleto ? '<span class="avviso">da verificare</span><div class="sub">mancano contabili</div>' : rs.inizio.totale != null ? segno(rs.inizio.totale) + `<div class="sub">${pct(rs.inizio.pct)}</div>` : '—'}</td></tr>`;
      });
      $('#chiusitab').innerHTML = righe.join(''); $('#chiusi').hidden = !righe.length;
    }

    function apriStrumento(k) {
      const s = st(k), r = righePos.find(x => x.k === k);
      const acq = (dati.movimenti || []).filter(m => m.codice === k && ['acquisto', 'vendita', 'rimborso', 'trasferimento'].includes(m.tipo)).sort((a, b) => b.data.localeCompare(a.data));
      $('#pcontenuto').innerHTML = `<div class="sub">${esc(s.classe)}${s.isin ? ' · ' + esc(s.isin) : ''}</div><h3>${esc(s.nome)}</h3><p>${esc(s.descrizione)}</p>
        <dl class="fatti">${s.ter && s.ter !== '—' ? `<dt>Costo annuo (TER)</dt><dd>${esc(s.ter)}</dd>` : ''}${(s.caratteristiche || []).map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
        ${r ? `<div class="kpis due"><div class="kpi"><div class="etichetta">Quote</div><div class="v num">${fmt(r.q, eNominale(k) ? 0 : (r.q % 1 ? 3 : 0))}${eNominale(k) ? ' nom.' : ''}</div></div><div class="kpi"><div class="etichetta">Prezzo</div><div class="v num">${r.p ? fmt(r.p.prezzo) : '—'}</div>${r.p && r.p.vecchio ? `<div class="sub avviso">del ${ggmm(r.p.dataFonte)}</div>` : ''}</div><div class="kpi"><div class="etichetta">Prezzo medio</div><div class="v num">${r.pmc != null ? fmt(r.pmc) : '—'}</div></div><div class="kpi"><div class="etichetta">Guadagno</div><div class="v num ${cls(r.gain)}">${r.gain != null ? segno(r.gain) : '—'}</div></div></div>` : ''}
        ${bloccoRendimento(rendimentoStrumento(dati, serieF, pz, k, oggi))}
        <h4>Operazioni</h4><div class="scorre"><table><thead><tr><th>Data</th><th>Tipo</th><th class="r">Quantità</th><th class="r">Prezzo</th></tr></thead><tbody>
        ${acq.map(m => `<tr><td>${dataIt(m.data)}</td><td>${ETICHETTE[m.tipo]}</td><td class="r num">${fmt(m.quantita, m.quantita % 1 ? 3 : 0)}</td><td class="r num">${fmt(m.prezzo, 3)}</td></tr>`).join('')}</tbody></table></div>
        <p class="nota">Il prezzo medio si ricalcola a ogni acquisto: (quantità precedente × prezzo medio + nuovo acquisto con commissioni) ÷ quantità totale.</p>`;
      $('#pannello').classList.add('aperto'); $('#pannello').setAttribute('aria-hidden', 'false'); $('#chiudi').focus();
    }
    function tabOperazioni() {
      const ops = operazioni(dati.movimenti || [], pmcIni).filter(o => o.tipo !== 'trasferimento');
      const imp = (dati.comunicati || []).filter(c => c.tipo === 'imposta');
      const codici = [...new Set(ops.map(o => o.codice))].sort(), anni = [...new Set(ops.map(o => o.data.slice(0, 4)))].sort().reverse();
      if (!$('#opstr').options.length) {
        $('#opstr').innerHTML = '<option value="">Tutti</option>' + codici.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
        $('#opanno').innerHTML = '<option value="">Tutti</option>' + anni.map(a => `<option>${a}</option>`).join('');
      }
      $('#optab').innerHTML = ops.filter(o => (!stato.opStr || o.codice === stato.opStr) && (!stato.opAnno || o.data.startsWith(stato.opAnno)))
        .sort((a, b) => b.data.localeCompare(a.data)).map(o => {
          const i = imp.find(c => c.data === o.data && (!c.codice || c.codice === o.codice));
          return `<tr><td class="num">${dataIt(o.data)}</td><td>${ETICHETTE[o.tipo]}</td><td><strong>${esc(o.codice)}</strong><div class="sub">${esc(st(o.codice).nome)}</div></td>
            <td class="r num">${fmt(o.quantita, o.quantita % 1 ? 3 : 0)}</td><td class="r num">${fmt(o.prezzo, 3)}</td><td class="r num">${fmt(o.commissioni)}</td>
            <td class="r num">${segno(o.totale || 0)}</td><td class="r num ${cls(o.realizzato)}">${o.realizzato != null ? segno(o.realizzato) : ''}${i ? `<div class="sub">imposta ${eur(Math.abs(i.importo))}</div>` : ''}</td></tr>`;
        }).join('') || '<tr><td colspan="8" class="nota">Nessuna operazione.</td></tr>';
    }

    function righeMovimenti() {
      const r = (dati.movimenti || []).filter(m => m.tipo !== 'trasferimento').map(m => ({ data: m.data, tipo: m.tipo, importo: m.importo || 0, fonte: 'contabile',
        descr: `${ETICHETTE[m.tipo]} ${m.codice}${m.quantita && ['acquisto', 'vendita'].includes(m.tipo) ? ` · ${fmt(m.quantita, m.quantita % 1 ? 3 : 0)} a ${fmt(m.prezzo, 3)}` : ''}${m.ritenuta ? ` (ritenuta ${eur(m.ritenuta)})` : ''}` }));
      (dati.comunicati || []).filter(c => ['versamento', 'prelievo', 'bollo', 'imposta', 'commissione'].includes(c.tipo)).forEach(c => r.push({
        data: c.data, tipo: c.tipo, importo: (c.tipo === 'versamento' ? 1 : -1) * Math.abs(c.importo || 0), fonte: 'comunicato', descr: c.nota || ETICHETTE[c.tipo] }));
      return r.sort((a, b) => b.data.localeCompare(a.data));
    }
    function tabMovimenti() {
      $('#movfiltri').innerHTML = FILTRI.map(([k, l]) => `<button class="chip" data-k="${k}" aria-pressed="${k === stato.filtroMov}">${l}</button>`).join('');
      const f = stato.filtroMov;
      $('#movtab').innerHTML = righeMovimenti().filter(m => f === 'tutti' || m.tipo === f || (f === 'cedola' && m.tipo === 'provento'))
        .map(m => `<tr><td class="num">${dataIt(m.data)}</td><td><span class="tag t-${m.tipo}">${ETICHETTE[m.tipo]}</span></td><td>${esc(m.descr)}</td>
          <td class="r num ${cls(m.importo)}">${segno(m.importo)}</td><td><span class="tag ${m.fonte === 'comunicato' ? 't-man' : ''}">${m.fonte}</span></td></tr>`).join('')
        || '<tr><td colspan="5" class="nota">Nessun movimento di questo tipo.</td></tr>';
    }

    function tabCosti() {
      const c = costiPerAnno(dati); const a = c.find(x => x.anno === anno) || { commissioni: 0, bollo: 0, imposte: 0, ritenute: 0 };
      $('#costikpi').innerHTML = [['Commissioni ' + anno, a.commissioni], ['Bollo ' + anno, a.bollo], ['Imposte sui guadagni ' + anno, a.imposte], ['Ritenute su cedole ' + anno, a.ritenute]]
        .map(([l, v]) => `<div class="kpi"><div class="etichetta">${l}</div><div class="v num">${eur(v)}</div></div>`).join('');
      $('#costitab').innerHTML = c.slice().reverse().map(r => `<tr><td>${r.anno}</td><td class="r num">${eur(r.commissioni)}</td><td class="r num">${eur(r.bollo)}</td><td class="r num">${eur(r.imposte)}</td><td class="r num">${eur(r.ritenute)}</td>
        <td class="r num"><strong>${eur(r.commissioni + r.bollo + r.imposte + r.ritenute)}</strong></td></tr>`).join('');
    }

    function tabRendimenti() {
      const s = serieVista(), neutra = stato.vista === 'previdenza';
      const tw = twrAnnuo(s), mw = mwrAnnuo(s), cm = caloMassimo(s);
      const k = (e, v, sub = '', c = '') => `<div class="kpi"><div class="etichetta">${e}</div><div class="v num ${c}">${v}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div>`;
      $('#rendkpi').innerHTML = neutra ? k('Rendimento', '—', 'il fondo pensione si aggiorna con l\'estratto: senza i versamenti non si calcola') :
        k('TWR annuo', pct(tw.annuo != null ? tw.annuo : tw.totale), tw.annuo != null ? 'come sono andati gli investimenti' : 'dall\'inizio, meno di un anno', cls(tw.annuo != null ? tw.annuo : tw.totale)) +
        k('MWR annuo', pct(mw.annuo != null ? mw.annuo : mw.totale), 'quanto hanno reso i soldi versati', cls(mw.annuo != null ? mw.annuo : mw.totale)) +
        k('Calo massimo', cm.calo ? pct(cm.calo) : '—', cm.calo ? `da ${nomeMese(cm.picco)} a ${nomeMese(cm.minimo)}` : 'mai sceso sotto il massimo', cm.calo ? 'neg' : '') +
        k('Recupero', cm.calo ? (cm.recupero ? cm.mesiRecupero + ' mesi' : 'in corso') : '—', cm.recupero ? 'tornato al massimo a ' + nomeMese(cm.recupero) : cm.calo ? 'non ancora tornato al massimo' : '');
      $('#calvista').textContent = conFuori ? 'Vista: ' + VISTE[stato.vista] : '';
      const mm = neutra ? [] : rendimentiMensili(s), perAnno = {};
      mm.forEach(x => ((perAnno[x.mese.slice(0, 4)] = perAnno[x.mese.slice(0, 4)] || {})[+x.mese.slice(5, 7) - 1] = x.r));
      const cella = r => { if (r == null) return '<td class="cal vuota"></td>'; const p = Math.round(Math.min(Math.abs(r) / 0.05, 1) * 100);
        return `<td class="cal ${r >= 0 ? 'cal-pos' : 'cal-neg'}${p >= 60 ? ' forte' : ''}" style="--p:${p}%" title="${pct(r, 2)}">${(r >= 0 ? '+' : '') + fmt(r * 100, 1)}</td>`; };
      $('#calendario').innerHTML = mm.length ? `<table class="calendario"><thead><tr><th></th>${MESI.map(m => `<th class="r">${m}</th>`).join('')}<th class="r">Anno</th></tr></thead><tbody>
        ${Object.keys(perAnno).sort().reverse().map(y => { const ra = rendimentoTWR(s, (y - 1) + '-12', y + '-12');
          return `<tr><th>${y}</th>${MESI.map((_, i) => cella(perAnno[y][i])).join('')}<td class="r num ${cls(ra)}"><strong>${pct(ra)}</strong></td></tr>`; }).join('')}</tbody></table>`
        : '<p class="nota">Nessun rendimento mensile da mostrare.</p>';
      const anni = [...new Set(serieF.map(x => +x.mese.slice(0, 4)))].sort();
      const colonne = [['Fineco', serieF], ...(codBeni.length ? [['Beni reali', serieB]] : []), ...(conFuori ? [['Complessivo', SERIE.tutto]] : [])];
      $('#rendhead').innerHTML = `<tr><th>Anno</th>${colonne.map(([n]) => `<th class="r">${colonne.length > 1 ? n : 'Rendimento'}</th>`).join('')}</tr>`;
      $('#rendtab').innerHTML = anni.slice().reverse().map(y => { const v = colonne.map(([, sr]) => rendimentoTWR(sr, (y - 1) + '-12', y + '-12')); if (v[0] == null) return '';
        return `<tr><td>${y}${y === anno ? ' <span class="sub">(in corso)</span>' : ''}</td>${v.map((x, i) => `<td class="r num ${cls(x)}">${i === v.length - 1 && v.length > 1 ? `<strong>${pct(x)}</strong>` : pct(x)}</td>`).join('')}</tr>`; }).join('')
        || '<tr><td colspan="4" class="nota">Serve almeno un anno completo di storico.</td></tr>';
    }

    contenitore.addEventListener('click', e => {
      const t = e.target.closest('[data-tab]');
      if (t) { const k = t.dataset.tab; contenitore.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b === t)); contenitore.querySelectorAll('[data-sez]').forEach(s => (s.hidden = s.dataset.sez !== k)); return; }
      const v = e.target.closest('#vista [data-vista]');
      if (v) { stato.vista = v.dataset.vista; contenitore.querySelectorAll('#vista [data-vista]').forEach(b => b.setAttribute('aria-pressed', b === v)); aggiorna(); return; }
      const p = e.target.closest('#periodo [data-r]');
      if (p) { stato.periodo = p.dataset.r; contenitore.querySelectorAll('#periodo [data-r]').forEach(b => b.setAttribute('aria-pressed', b === p)); grafico(); return; }
      const m = e.target.closest('#movfiltri [data-k]'); if (m) { stato.filtroMov = m.dataset.k; tabMovimenti(); return; }
      const r = e.target.closest('tr.cliccabile'); if (r) { apriStrumento(r.dataset.codice); return; }
      if (e.target.closest('#chiudi')) { $('#pannello').classList.remove('aperto'); $('#pannello').setAttribute('aria-hidden', 'true'); }
    });
    contenitore.addEventListener('keydown', e => { const r = e.target.closest && e.target.closest('tr.cliccabile'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); apriStrumento(r.dataset.codice); } if (e.key === 'Escape') $('#chiudi').click(); });
    contenitore.addEventListener('change', e => { if (e.target.id === 'opstr') { stato.opStr = e.target.value; tabOperazioni(); } if (e.target.id === 'opanno') { stato.opAnno = e.target.value; tabOperazioni(); } });
    let attesa = null, larg = $('#mappa').clientWidth;
    window.addEventListener('resize', () => { clearTimeout(attesa); attesa = setTimeout(() => { if ($('#mappa') && $('#mappa').clientWidth !== larg) { larg = $('#mappa').clientWidth; const rr = righeVista(); mappa(rr, rr.reduce((a, r) => a + Math.max(0, r.val || 0), 0)); } }, 150); });

    // Su telefono ogni riga diventa una scheda: a ogni cella serve l'etichetta della sua colonna (data-label, letta dal CSS).
    function etichette() {
      contenitore.querySelectorAll('table:not(.calendario)').forEach(t => {
        const intest = [...t.querySelectorAll('thead th')].map(th => th.textContent.trim());
        t.classList.add('carte');
        t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { if (intest[i]) td.dataset.label = intest[i]; }));
      });
    }
    contenitore.addEventListener('click', etichette); contenitore.addEventListener('change', etichette);

    tabChiusi(); aggiorna(); tabOperazioni(); tabMovimenti(); tabCosti(); etichette();
  }
  g.avvia = avvia;
})(window);
