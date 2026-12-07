(() => {
  'use strict';

  const STORAGE_KEY = 'resiste-investis-v1';
  const QUICK_AMOUNTS = [50, 100, 200, 500, 1000, 2000]; // en centimes
  const TAGS = ['Café', 'Snack', 'Boisson', 'Fast-food', 'Vêtements', 'Appli / jeu', 'Shopping'];

  const $ = (id) => document.getElementById(id);
  const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  const fmt = (cents) => euro.format(cents / 100);
  const fmtShort = (cents) => (cents % 100 === 0 ? `${cents / 100} €` : fmt(cents));

  // ---------- Données ----------
  // entry = { id, type: 'save' | 'invest', cents, label, ts }
  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { entries: [], rate: 7, years: 10 };
      const data = JSON.parse(raw);
      return {
        entries: Array.isArray(data.entries) ? data.entries.filter(isValidEntry) : [],
        rate: Number.isFinite(data.rate) ? data.rate : 7,
        years: Number.isFinite(data.years) ? data.years : 10,
      };
    } catch {
      return { entries: [], rate: 7, years: 10 };
    }
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function isValidEntry(e) {
    return e && (e.type === 'save' || e.type === 'invest') &&
      Number.isInteger(e.cents) && e.cents > 0 && Number.isFinite(e.ts);
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function parseAmount(str) {
    const clean = String(str).replace(/\s|€/g, '').replace(',', '.');
    if (!/^\d+(\.\d{0,2})?$/.test(clean)) return null;
    const cents = Math.round(parseFloat(clean) * 100);
    return cents > 0 ? cents : null;
  }

  function addEntry(type, cents, label = '') {
    const entry = { id: uid(), type, cents, label: label.trim().slice(0, 40), ts: Date.now() };
    state.entries.push(entry);
    save();
    render();
    return entry;
  }

  function removeEntry(id) {
    state.entries = state.entries.filter((e) => e.id !== id);
    save();
    render();
  }

  // ---------- Calculs ----------
  function startOfDay(d = new Date()) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }
  function startOfWeek() {
    const d = new Date();
    const day = (d.getDay() + 6) % 7; // lundi = 0
    return startOfDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() - day));
  }
  function startOfMonth() {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  }

  function totals() {
    const sod = startOfDay(), sow = startOfWeek(), som = startOfMonth();
    const last30 = Date.now() - 30 * 24 * 3600 * 1000;
    const t = { saved: 0, invested: 0, today: 0, week: 0, month: 0, count: 0, last30: 0 };
    for (const e of state.entries) {
      if (e.type === 'invest') { t.invested += e.cents; continue; }
      t.saved += e.cents;
      t.count++;
      if (e.ts >= sod) t.today += e.cents;
      if (e.ts >= sow) t.week += e.cents;
      if (e.ts >= som) t.month += e.cents;
      if (e.ts >= last30) t.last30 += e.cents;
    }
    t.available = t.saved - t.invested;
    return t;
  }

  // Valeur future : capital de départ + versement mensuel, intérêts composés mensuels.
  function futureValue(startCents, monthlyCents, annualRatePct, years) {
    const months = Math.round(years * 12);
    const i = annualRatePct / 100 / 12;
    if (i === 0) return startCents + monthlyCents * months;
    const g = Math.pow(1 + i, months);
    return startCents * g + monthlyCents * ((g - 1) / i);
  }

  // ---------- Affichage ----------
  let selectedTag = '';

  function render() {
    const t = totals();
    $('available').textContent = fmt(Math.max(0, t.available));
    $('totalSaved').textContent = fmt(t.saved);
    $('totalInvested').textContent = fmt(t.invested);
    $('today').textContent = fmt(t.today);
    $('week').textContent = fmt(t.week);
    $('month').textContent = fmt(t.month);
    $('count').textContent = String(t.count);
    renderProjection(t);
    renderHistory();
  }

  function renderProjection(t) {
    const rate = clamp(parseFloat($('rate').value) || 0, 0, 30);
    const years = clamp(parseInt($('years').value, 10) || 1, 1, 50);
    const monthly = t.last30;
    const capital = Math.max(0, t.available) + t.invested;
    const withInvest = futureValue(capital, monthly, rate, years);
    const withoutInvest = capital + monthly * years * 12;
    const el = $('projection');

    if (capital === 0 && monthly === 0) {
      el.textContent = 'Commence à noter tes tentations évitées pour voir une projection.';
      return;
    }
    el.innerHTML =
      `En gardant ton rythme actuel (<b>${fmt(monthly)}</b> / mois) et en investissant tout ` +
      `à ${rate.toLocaleString('fr-FR')} % par an, tu aurais dans ${years} an${years > 1 ? 's' : ''} environ :<br>` +
      `<strong>${fmt(Math.round(withInvest))}</strong><br>` +
      `<span class="hint">contre ${fmt(Math.round(withoutInvest))} si l'argent dormait simplement de côté.</span>`;
  }

  function renderHistory() {
    const list = $('history');
    list.textContent = '';
    const entries = [...state.entries].sort((a, b) => b.ts - a.ts);
    $('empty').hidden = entries.length > 0;
    $('undo').hidden = state.entries.length === 0;

    const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    const timeFmt = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const today = startOfDay();
    const yesterday = today - 24 * 3600 * 1000;

    let lastDay = null;
    for (const e of entries.slice(0, 200)) {
      const day = startOfDay(new Date(e.ts));
      if (day !== lastDay) {
        lastDay = day;
        const h = document.createElement('li');
        h.className = 'day';
        h.textContent = day === today ? "Aujourd'hui" : day === yesterday ? 'Hier' : dayFmt.format(day);
        list.appendChild(h);
      }
      const li = document.createElement('li');

      const what = document.createElement('div');
      what.className = 'what';
      const name = document.createElement('span');
      name.textContent = e.type === 'invest' ? 'Investi' + (e.label ? ` · ${e.label}` : '') : (e.label || 'Tentation évitée');
      const when = document.createElement('span');
      when.className = 'when';
      when.textContent = timeFmt.format(e.ts);
      what.append(name, when);

      const val = document.createElement('span');
      val.className = 'val' + (e.type === 'invest' ? ' inv' : '');
      val.textContent = (e.type === 'invest' ? '−' : '+') + fmt(e.cents);

      const del = document.createElement('button');
      del.className = 'del';
      del.type = 'button';
      del.setAttribute('aria-label', 'Supprimer');
      del.textContent = '✕';
      del.addEventListener('click', () => {
        if (confirm(`Supprimer ${fmt(e.cents)} ${e.label ? '(' + e.label + ')' : ''} ?`)) removeEntry(e.id);
      });

      li.append(what, val, del);
      list.appendChild(li);
    }
  }

  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }

  let toastTimer;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function buzz() {
    if (navigator.vibrate) navigator.vibrate(30);
  }

  const CHEERS = ['Bien joué !', 'Bravo !', 'Une victoire de plus !', 'Ton futur toi te remercie !', 'Solide !', 'Discipline 💪'];
  function cheer(cents) {
    const t = totals();
    toast(`+${fmtShort(cents)} · ${CHEERS[Math.floor(Math.random() * CHEERS.length)]} Total : ${fmt(t.saved)}`);
  }

  function currentLabel() {
    return $('what').value.trim() || selectedTag;
  }

  function resetLabel() {
    $('what').value = '';
    selectedTag = '';
    for (const c of document.querySelectorAll('.chip')) c.classList.remove('on');
  }

  // ---------- Interface ----------
  function buildUI() {
    const quick = $('quick');
    for (const cents of QUICK_AMOUNTS) {
      const b = document.createElement('button');
      b.className = 'amount';
      b.type = 'button';
      b.textContent = fmtShort(cents);
      b.addEventListener('click', () => {
        addEntry('save', cents, currentLabel());
        buzz();
        cheer(cents);
        resetLabel();
      });
      quick.appendChild(b);
    }

    const tags = $('tags');
    for (const tag of TAGS) {
      const c = document.createElement('button');
      c.className = 'chip';
      c.type = 'button';
      c.textContent = tag;
      c.addEventListener('click', () => {
        const on = selectedTag !== tag;
        selectedTag = on ? tag : '';
        for (const other of tags.children) other.classList.toggle('on', on && other === c);
      });
      tags.appendChild(c);
    }

    $('customForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const cents = parseAmount($('customAmount').value);
      if (!cents) { toast('Montant invalide (ex : 3,50)'); return; }
      addEntry('save', cents, currentLabel());
      $('customAmount').value = '';
      buzz();
      cheer(cents);
      resetLabel();
    });

    $('investAll').addEventListener('click', () => {
      const avail = totals().available;
      $('investAmount').value = avail > 0 ? (avail / 100).toFixed(2).replace('.', ',') : '';
    });

    $('investForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const cents = parseAmount($('investAmount').value);
      if (!cents) { toast('Montant invalide'); return; }
      const avail = totals().available;
      if (cents > avail && !confirm(`Tu n'as que ${fmt(Math.max(0, avail))} disponible. Enregistrer quand même ${fmt(cents)} ?`)) return;
      addEntry('invest', cents);
      $('investAmount').value = '';
      toast(`${fmt(cents)} investis. Ton argent travaille pour toi 🚀`);
    });

    $('rate').value = state.rate;
    $('years').value = state.years;
    for (const id of ['rate', 'years']) {
      $(id).addEventListener('input', () => {
        state.rate = clamp(parseFloat($('rate').value) || 0, 0, 30);
        state.years = clamp(parseInt($('years').value, 10) || 1, 1, 50);
        save();
        renderProjection(totals());
      });
    }

    $('undo').addEventListener('click', () => {
      const last = [...state.entries].sort((a, b) => b.ts - a.ts)[0];
      if (!last) return;
      removeEntry(last.id);
      toast(`Annulé : ${fmt(last.cents)}`);
    });

    $('export').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `resiste-investis-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });

    $('importFile').addEventListener('change', async (ev) => {
      const file = ev.target.files[0];
      ev.target.value = '';
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        const entries = Array.isArray(data.entries) ? data.entries.filter(isValidEntry) : null;
        if (!entries) throw new Error('format');
        if (!confirm(`Importer ${entries.length} entrée(s) ? Cela remplace les données actuelles.`)) return;
        state = {
          entries,
          rate: Number.isFinite(data.rate) ? data.rate : state.rate,
          years: Number.isFinite(data.years) ? data.years : state.years,
        };
        $('rate').value = state.rate;
        $('years').value = state.years;
        save();
        render();
        toast('Import réussi ✅');
      } catch {
        toast('Fichier invalide');
      }
    });

    $('reset').addEventListener('click', () => {
      if (!confirm('Effacer toutes les données ? Pense à exporter avant.')) return;
      state.entries = [];
      save();
      render();
      toast('Données effacées');
    });
  }

  buildUI();
  render();

  // Mode hors ligne / installable
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
