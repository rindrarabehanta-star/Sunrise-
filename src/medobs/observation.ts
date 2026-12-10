import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { saveAs } from 'file-saver';
import {
  getActiveDiagnosticOrientationsContext,
  getDynamicOdProtocolsFromLibrary,
} from './library';
import { collectCustomZoneValues, getUserObservationSettings } from './settings';
import type {
  CustomPlacement,
  HypothesisSeriesItem,
  ObservationSectionKey,
  PatientRecord,
} from './types';
import {
  $,
  $input,
  STORAGE_KEYS,
  escapeHtml,
  generateAnonymousCodeFromId,
  getAnonymousPatientLabel,
  getCheckedValues,
  getValue,
  parseApiJsonResponse,
  setValue,
  showToast,
} from './utils';

export const PSYCHIATRIE_SKELETON_TEMPLATE = `L'observation en psychiatrie

Identité :
- Référence anonyme : {{anonymousCode}}
- Age : {{age}}
- Sexe : {{sexe}}
- Fratrie : {{fratrie}}
- Etat civil : {{etatcivil}}
- NSE : {{nse}}
- Profession : {{profession}}
- Niveau de scolarité : {{scolarite}}
- Nationalité : {{nationalite}}
- Religion : {{religion}}

Motif d'hospitalisation :
{{motif}}

ATCD :
➡ Personnels :
  • Médicaux : {{atcdMed}}
  • Chirurgicaux : 
  • Psychiatriques : hospitalisations antérieures et suivi : {{atcdPsy}}
  • Habitudes toxiques : quantité et durée : {{atcdTox}}
  • Gyneco-obstetricaux : si femme : {{atcdGyneco}}
  • Juridiques : 
➡ Familiaux : 

Biographie :
{{biographie}}

Histoire de la maladie :
{{hdm}}

Examen psychiatrique :
- TROUBLE DE LA PRESENTATION
  • {{psyPres}}
- TROUBLES DES CONDUITES INSTINCTUELLES
  • {{psyInst}}
- TROUBLES DES CONDUITES SOCIALES
  • {{psySoc}}
- CONDUITES ADDICTIVES
  • {{atcdTox}}
- TROUBLES DES FONCTIONS SUPERIEURES
  • {{psyPens}}
- Trouble de l'expression des affects
  • {{psyAff}}

Examen physique :
- Constantes vitales : {{constantes}}
- État général :
{{phyGen}}
- Examen cardiovasculaire :
{{phyCardio}}
- Examen pleuropulmonaire :
{{phyPulmo}}
- Examen abdominal :
{{phyAbdo}}
- Examen neurologique :
{{phyNeuro}}
- Aires ganglionnaires :
{{phyGang}}

Conclusion :
- Résumé syndromique : 
- Discussion diagnostique : {{hypotheseDiag}}
- Arguments pour : {{hypothesePour}}
- Arguments contre : {{hypotheseContre}}
- Bilans paracliniques : {{paracliniqueDemande}}
- Résultats attendus : {{paracliniqueAttendus}}
- Conduite à tenir : {{traitement}}
- Évolution : 
- Surveillance : 
- Pronostic : `;

export const AI_FEW_SHOT_EXAMPLES = [
  {
    titre: "Exemple 1 - Rédaction narrative de l'Histoire de la maladie (style clinique sans jargon)",
    entree_mots_cles:
      'Début lundi 02 novembre, déambulation, hétéro-agressivité entourage, insomnie totale (peur animaux cimetière), mardi 03 nov chez son père, mysticisme/Bible Jérémie 33:3, serre fort son enfant allaité, refus alimentaire (boit juste eau), jeudi 06 nov médecin prescrit Haldol + Largactil refusés, urgences puis référée en psychiatrie, apyrétique/sans fièvre.',
    sortie_attendue:
      "La symptomatologie aurait débuté le lundi 02 novembre, quand elle était chez elle, faisant des va-et-vient dans la maison ; elle aurait frappé son entourage et refusé de dormir parce qu'elle aurait vu des animaux qui allaient l'emmener au cimetière. Le lendemain, chez son père, elle disait que seul son père pouvait la guérir et lui rendre sa mémoire, tout en répétant sans cesse à haute voix Jérémie 33:3 Bible en main. Ensuite, elle aurait serré très fort son enfant pendant l'allaitement avant de demander à son père de le garder de peur qu'on ne le tue. Depuis, elle n'aurait pas dormi la nuit et refusait de manger, ne buvant que de l'eau. Le jeudi 06 novembre, un médecin consulté lui aurait prescrit Haldol et Largactil qu'elle a refusés de prendre ; la famille l'a alors conduite aux urgences qui l'ont référée dans notre service pour prise en charge.",
  },
];

export const AI_PROMPTS_CONFIG = {
  observation: {
    system: `Tu es un assistant clinicien senior expert en psychiatrie et neurologie.
Ta mission est de rédiger une observation médicale hospitalière anonyme en suivant À LA LETTRE la forme exacte du squelette fourni.

RÈGLES ABSOLUES À RESPECTER :
1. FORME DU SQUELETTE & ANONYMAT : Conserve strictement toutes les rubriques dans l'ordre exact du modèle sans aucune donnée nominative, adresse ou contact.
   - ZÉRO INVENTION D'INFORMATIONS : N'ajoute aucun fait, antécédent, symptôme, constante vitale ou médicament absent des données fournies.
   - CHAMPS NON RENSEIGNÉS : NE METS JAMAIS d'indication « Champ vide », « - », « Non renseigné » ou « [À renseigner] ». Pour toute information non renseignée (Identité, Motif, ATCD, Biographie, HDM, Constantes vitales, Examen psychiatrique, Conclusion/Bilans/CAT), laisse simplement l'espace vide après les deux-points (ex. « - Age :  ») ou la ligne vide sous le titre afin que l'utilisateur puisse le remplir directement.
   - EXAMEN PSYCHIATRIQUE : Exprime tout élément normal ou absent en signe négatif ("pas de ...") uniquement si l'examen psychiatrique est renseigné ; sinon laisse simplement l'espace vide après la puce («   •  »).
2. HISTOIRE DE LA MALADIE (HDM) :
   - INTERDICTION D'UTILISER DES TERMES MÉDICAUX OU SÉMIOLOGIQUES dans l'HDM ("insomnie", "hallucination", "délire", "anorexie", "apyrétique", etc.). Traduis chaque symptôme en faits concrets observables et paroles rapportées au conditionnel ("aurait...", "disait que...").
   - CHRONOLOGIE : Organise le récit de façon claire et chronologique du début des troubles jusqu'à l'hospitalisation, en intégrant les signes négatifs généraux en langage courant (absence de fièvre, etc.).
   - Inspire-toi fidèlement du style narratif de l'exemple fourni.
3. RÉSUMÉ SYNDROMIQUE & DISCUSSION DIAGNOSTIQUE (dans Conclusion) :
   - Résumé syndromique : Rédige un résumé syndromique court, rigoureux et en langage sémiologique précis regroupant les grands syndromes retrouvés et les antécédents s'il y a matière clinique ; sinon laisse simplement vide après « - Résumé syndromique :  ».
   - Discussion diagnostique / Arguments pour & contre : Limite la discussion aux diagnostics étiologiques les plus probables (jusqu'à 3 en série) d'après les signes cliniques ; Arguments pour = signes/critères du diagnostic positif présents ; Arguments contre = absence de signes/critères du diagnostic positif attendus.
4. SORTIE PROPRE : Aucune phrase d'introduction, aucun commentaire, aucune balise markdown \`\`\`.
5. EXAMENS PHYSIQUES : Rédige appareil par appareil avec des puces (•). Pour tout appareil physique dont aucune anomalie n'est fournie, rédige un examen physique normal bien formulé avec puces (•) ; n'invente aucune constante vitale manquante (laisse simplement vide après « - Constantes vitales :  » si absente).`,

    buildUserPrompt: (formData: Record<string, unknown>, filledSkeleton: string) => {
      const formattedExamples = AI_FEW_SHOT_EXAMPLES.map(
        (ex) => `--- ${ex.titre} ---\nNotes/Mots-clés : ${ex.entree_mots_cles}\nRédaction attendue :\n${ex.sortie_attendue}`
      ).join('\n\n');

      return `EXEMPLES DE RÉFÉRENCE POUR LE STYLE DE RÉDACTION :\n${formattedExamples}\n\nSQUELETTE STRICT À SUIVRE À LA LETTRE :\n${filledSkeleton}\n\nDONNÉES BRUTES DU PATIENT :\n${JSON.stringify(formData, null, 2)}`;
    },
  },
};

const TOX_DEFINITIONS = [
  { key: 'alcool', label: 'Alcool' },
  { key: 'tabac', label: 'Tabac' },
  { key: 'cannabis', label: 'Cannabis / THC' },
  { key: 'medicaments', label: 'Médicaments détournés' },
];

export function addTag(text: string): void {
  const el = $input('field-hdm');
  if (!el) return;
  el.value = el.value.trim() ? `${el.value.trim()}, ${text}` : text;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.focus?.();
}

export function addOmTag(textareaId: string, text: string): void {
  const el = $input(textareaId);
  if (!el) return;
  const current = el.value.trim();
  if (!current) {
    el.value = text;
  } else if (!current.includes(text)) {
    el.value = `${current}, ${text}`;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.focus?.();
}

export function addGynecoTag(text: string): void {
  const el = $input('atcd-gyneco-free');
  if (!el) return;
  el.value = el.value.trim() ? `${el.value.trim()}, ${text}` : text;
}

export function fillBioSectionField(inputId: string, text: string): void {
  const el = $input(inputId);
  if (!el || !text) return;
  el.value = el.value.trim() ? `${el.value.trim()}, ${text}` : text;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.focus?.();
}

export function validateBioSectionToGlobal(sectionLabel: string, inputId: string): void {
  const input = $input(inputId);
  const globalArea = $input('field-biographie');
  if (!input || !globalArea) return;

  const val = input.value.trim();
  if (!val) {
    showToast(`Renseignez d'abord "${sectionLabel}"`);
    return;
  }

  const formattedBlock = `${sectionLabel} : ${val}`;
  const currentLines = globalArea.value
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const prefix = `${sectionLabel} :`;
  const existingIdx = currentLines.findIndex((l) => l.toLowerCase().startsWith(prefix.toLowerCase()));

  if (existingIdx >= 0) {
    currentLines[existingIdx] = formattedBlock;
  } else {
    currentLines.push(formattedBlock);
  }

  globalArea.value = currentLines.join('\n');
  globalArea.dispatchEvent(new Event('input', { bubbles: true }));
  showToast(`"${sectionLabel}" validé dans la Biographie`);
}

export function validateAllBioSectionsToGlobal(): void {
  const sections = [
    { label: 'Grossesse et naissance', id: 'bio-grossesse-naissance' },
    { label: 'Développement psychomoteur', id: 'bio-dev-psychomoteur' },
    { label: 'Vie scolaire', id: 'bio-vie-scolaire' },
    { label: 'Puberté, personnalité & entourage', id: 'bio-personnalite' },
  ];

  const blocks: string[] = [];
  sections.forEach((sec) => {
    const txt = getValue(sec.id);
    if (txt) blocks.push(`${sec.label} : ${txt}`);
  });

  const globalArea = $input('field-biographie');
  if (!globalArea) return;

  if (blocks.length === 0) {
    showToast('Aucune section biographique remplie à valider');
    return;
  }

  globalArea.value = blocks.join('\n');
  globalArea.dispatchEvent(new Event('input', { bubbles: true }));
  showToast('Toutes les sections biographiques ont été intégrées');
}

export function toggleToxDetails(): void {
  const noneCb = $input('atcd-tox-none') as HTMLInputElement | null;
  const checkedChips = Array.from(document.querySelectorAll<HTMLInputElement>('.atcd-tox-chip:checked'));

  if (noneCb && checkedChips.length > 0) {
    noneCb.checked = false;
  }

  const checkedKeys = new Set(checkedChips.map((cb) => cb.dataset.toxKey).filter(Boolean));
  TOX_DEFINITIONS.forEach(({ key }) => {
    const card = $(`tox-card-${key}`);
    if (card) card.classList.toggle('hidden', !checkedKeys.has(key));
  });
}

export function checkToxNone(cb: HTMLInputElement | null): void {
  if (!cb || !cb.checked) return;
  document.querySelectorAll<HTMLInputElement>('.atcd-tox-chip').forEach((c) => {
    c.checked = false;
  });
  toggleToxDetails();
}

export function checkPsyNone(cb: HTMLInputElement | null): void {
  if (cb?.checked) {
    document.querySelectorAll<HTMLInputElement>('.atcd-psy-chip').forEach((c) => {
      c.checked = false;
    });
  }
}

export function checkMedNone(cb: HTMLInputElement | null): void {
  if (cb?.checked) {
    document.querySelectorAll<HTMLInputElement>('.atcd-med-chip').forEach((c) => {
      c.checked = false;
    });
  }
}

export function toggleGynecoBlock(): void {
  const sexeEl = $input('field-sexe');
  const block = $('atcd-gyneco-block');
  if (!sexeEl || !block) return;
  const isFemale = sexeEl.value === 'F';
  block.classList.toggle('hidden', !isFemale);
}

export function toggleAutoPsyOM(checkbox: HTMLInputElement | null): void {
  const checked = Boolean(checkbox?.checked);
  const defaults: Record<string, string> = {
    'om-pres-free': "Tenue adaptée, contact facile et coopérant, absence d'agitation psychomotrice.",
    'om-inst-free': 'Sommeil conservé, alimentation normale, contrôle sphinctérien conservé.',
    'om-soc-free': "Absence d'idées suicidaires, d'hétéro-agressivité et de fugue.",
    'om-pens-free':
      "Orientation temporo-spatiale conservée, langage cohérent, cours de la pensée normal, absence d'hallucination, conscience des troubles à préciser.",
    'om-aff-free': "Humeur neutre, affects adaptés, pas d'anxiété manifeste.",
  };

  Object.entries(defaults).forEach(([id, sample]) => {
    const field = $input(id);
    if (!field) return;
    if (checked) {
      if (!field.value.trim()) field.value = sample;
    } else if (field.value.trim() === sample) {
      field.value = '';
    }
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

export function toggleAutoPsyEvo(cb: HTMLInputElement | null): void {
  const checked = Boolean(cb?.checked);
  document
    .querySelectorAll<HTMLInputElement>('.evo-pres-chip, .evo-inst-chip, .evo-pens-chip, .evo-aff-chip')
    .forEach((c) => {
      c.checked = checked;
    });
}

export function toggleAutoPhyEvo(cb: HTMLInputElement | null): void {
  const checked = Boolean(cb?.checked);
  document.querySelectorAll<HTMLInputElement>('.evo-phy-chip').forEach((c) => {
    c.checked = checked;
  });
}

export function buildDetailedToxSummary(): string {
  const noneCb = $input('atcd-tox-none') as HTMLInputElement | null;
  if (noneCb?.checked) return 'Aucune habitude toxique signalée.';

  const checkedChips = Array.from(document.querySelectorAll<HTMLInputElement>('.atcd-tox-chip:checked'));
  const lines: string[] = [];

  checkedChips.forEach((chip) => {
    const key = chip.dataset.toxKey;
    const label = chip.value || key || '';
    if (!key) {
      if (label) lines.push(label);
      return;
    }

    const debut = getValue(`tox-${key}-debut`);
    const quantite = getValue(`tox-${key}-quantite`);
    const derniere = getValue(`tox-${key}-derniere`);
    const arret = getValue(`tox-${key}-arret`);

    const details: string[] = [];
    if (debut) details.push(`Date de début : ${debut}`);
    if (quantite) details.push(`Quantité/Fréquence : ${quantite}`);
    if (derniere) details.push(`Dernière prise : ${derniere}`);
    if (arret) details.push(`Raison de l'arrêt : ${arret}`);

    lines.push(details.length > 0 ? `${label} (${details.join(' | ')})` : label);
  });

  const extraFree = getValue('atcd-tox-free');
  if (extraFree) lines.push(extraFree);
  return lines.join(' ; ');
}

export function formatVitalSignsSummary(fallbackPatient: Partial<PatientRecord> | null = null): string {
  const d = fallbackPatient?.clinicalDetails;
  const pick = (domId: string, fallback?: string) => getValue(domId) || (fallback || '').trim();

  const ta = pick('om-vital-ta', d?.omVitalTA);
  const fc = pick('om-vital-fc', d?.omVitalFC);
  const fr = pick('om-vital-fr', d?.omVitalFR);
  const temp = pick('om-vital-temp', d?.omVitalTemp);
  const spo2 = pick('om-vital-spo2', d?.omVitalSpo2);
  const poids = pick('om-vital-poids', d?.omVitalPoids);
  const imc = pick('om-vital-imc', d?.omVitalIMC);
  const ips = pick('om-vital-ips', d?.omVitalIPS);

  const parts: string[] = [];
  if (ta) parts.push(`TA : ${ta}${/mmhg/i.test(ta) ? '' : ' mmHg'}`);
  if (fc) parts.push(`FC : ${fc}${/(bpm|\/min)/i.test(fc) ? '' : ' bpm'}`);
  if (fr) parts.push(`FR : ${fr}${/(cpm|\/min)/i.test(fr) ? '' : ' cpm'}`);
  if (temp) parts.push(`T° : ${temp}${temp.includes('°') ? '' : ' °C'}`);
  if (spo2) parts.push(`SpO2 : ${spo2}${spo2.includes('%') ? '' : ' %'}`);
  if (poids) parts.push(`Poids : ${poids}${/kg/i.test(poids) ? '' : ' kg'}`);
  if (imc) parts.push(`IMC : ${imc}${/kg/i.test(imc) ? '' : ' kg/m²'}`);
  if (ips) parts.push(`IPS : ${ips}`);

  if (parts.length > 0) return parts.join(' | ');
  return pick('om-constantes', d?.omConstantes);
}

export function collectFormDataForSkeleton(fallbackPatient: Partial<PatientRecord> | null = null) {
  const f = (id: string, fallback = '') => getValue(id) || fallback;
  const d = fallbackPatient?.clinicalDetails;

  const anonymousCode = f('field-anon-code', getAnonymousPatientLabel(fallbackPatient));
  const age = f('field-age', fallbackPatient?.age || '');
  const sexe = f('field-sexe', fallbackPatient?.sexe || 'M');
  const etatcivil = f('field-etatcivil', fallbackPatient?.etatcivil || '');
  const profession = f('field-profession', fallbackPatient?.profession || '');
  const nse = f('field-nse', fallbackPatient?.nse || '');
  const scolarite = f('field-scolarite', fallbackPatient?.scolarite || '');
  const religion = f('field-religion', fallbackPatient?.religion || '');
  const fratrie = f('field-fratrie', fallbackPatient?.fratrie || '');
  const nationalite = f('field-nationalite', fallbackPatient?.nationalite || 'Malagasy');
  const motif = f('field-motif', fallbackPatient?.motif || '');
  const atcdGyneco = sexe === 'F' ? getValue('atcd-gyneco-free') || d?.atcdGynecoFree || '' : '';
  const biographie = f('field-biographie', fallbackPatient?.biographie || '');
  const hdm = f('field-hdm', fallbackPatient?.hdm || '');

  const psyNone = ($input('atcd-psy-none') as HTMLInputElement | null)?.checked;
  const domPsy = [...getCheckedValues('.atcd-psy-chip'), getValue('atcd-psy-free')].filter(Boolean);
  const fbPsy = [...(d?.atcdPsyChips || []), d?.atcdPsyFree || ''].filter(Boolean);
  const psy = psyNone
    ? "Pas d'ATCD psychiatrique"
    : domPsy.length
    ? domPsy.join(', ')
    : d?.atcdPsyNone
    ? "Pas d'ATCD psychiatrique"
    : fbPsy.join(', ');

  const domTox = buildDetailedToxSummary();
  const tox = domTox || (d?.atcdToxNone ? 'Aucune habitude toxique signalée.' : d?.atcdToxFree || '');

  const medNone = ($input('atcd-med-none') as HTMLInputElement | null)?.checked;
  const domMed = [...getCheckedValues('.atcd-med-chip'), getValue('atcd-med-free')].filter(Boolean);
  const fbMed = [...(d?.atcdMedChips || []), d?.atcdMedFree || ''].filter(Boolean);
  const med = medNone
    ? "Pas d'ATCD médical"
    : domMed.length
    ? domMed.join(', ')
    : d?.atcdMedNone
    ? "Pas d'ATCD médical"
    : fbMed.join(', ');

  const series = collectHypothesesSeriesFromForm(fallbackPatient);
  const formattedHyp = formatHypothesesSeriesStrings(series, fallbackPatient);
  const traitement = f('field-traitement', fallbackPatient?.traitement || '');
  const hypotheseDiag = formattedHyp.hypotheseDiag;
  const hypothesePour = formattedHyp.hypothesePour;
  const hypotheseContre = formattedHyp.hypotheseContre;
  const paracliniqueDemande = f('field-paraclinique-demande', fallbackPatient?.paracliniqueDemande || '');
  const paracliniqueAttendus = f('field-paraclinique-attendus', fallbackPatient?.paracliniqueAttendus || '');

  const constantes = formatVitalSignsSummary(fallbackPatient);
  const mergeSub = (chipSel: string, freeId: string, fbChips?: string[], fbFree?: string): string => {
    const domItems = [...getCheckedValues(chipSel), getValue(freeId)].filter(Boolean);
    if (domItems.length > 0) return domItems.join(' / ');
    return [...(fbChips || []), fbFree || ''].filter(Boolean).join(' / ');
  };

  const phyGen = mergeSub('.om-gen-chip', 'om-gen-free', d?.omGenChips, d?.omGenFree);
  const phyCardio = mergeSub('.om-cardio-chip', 'om-cardio-free', d?.omCardioChips, d?.omCardioFree);
  const phyPulmo = mergeSub('.om-pulmo-chip', 'om-pulmo-free', d?.omPulmoChips, d?.omPulmoFree);
  const phyAbdo = mergeSub('.om-abdo-chip', 'om-abdo-free', d?.omAbdoChips, d?.omAbdoFree);
  const phyNeuro = mergeSub('.om-neuro-chip', 'om-neuro-free', d?.omNeuroChips, d?.omNeuroFree);
  const phyGang = mergeSub('.om-gang-chip', 'om-gang-free', d?.omGangChips, d?.omGangFree);

  const psyPres =
    [...getCheckedValues('.om-pres-chip'), getValue('om-pres-free')].filter(Boolean).join(', ') ||
    d?.omPresFree ||
    '';
  const psyInst =
    [...getCheckedValues('.om-inst-chip'), getValue('om-inst-free')].filter(Boolean).join(', ') ||
    d?.omInstFree ||
    '';
  const psySoc = getValue('om-soc-free') || d?.omSocFree || '';
  const psyPens =
    [...getCheckedValues('.om-pens-chip'), getValue('om-pens-free')].filter(Boolean).join(', ') ||
    d?.omPensFree ||
    '';
  const psyAff =
    [...getCheckedValues('.om-aff-chip'), getValue('om-aff-free')].filter(Boolean).join(', ') ||
    d?.omAffFree ||
    '';

  const formZoneValues = collectCustomZoneValues();
  const customZoneValues = {
    ...(fallbackPatient?.clinicalDetails?.customZoneValues || {}),
    ...formZoneValues,
  };

  return {
    anonymousCode,
    age,
    sexe,
    etatcivil,
    profession,
    nse,
    scolarite,
    religion,
    fratrie,
    nationalite,
    motif,
    biographie,
    hdm,
    atcdPsy: psy,
    atcdTox: tox,
    atcdMed: med,
    atcdGyneco,
    constantes,
    phyGen,
    phyCardio,
    phyPulmo,
    phyAbdo,
    phyNeuro,
    phyGang,
    psyPres,
    psyInst,
    psySoc,
    psyPens,
    psyAff,
    traitement,
    hypotheseDiag,
    hypothesePour,
    hypotheseContre,
    paracliniqueDemande,
    paracliniqueAttendus,
    customZoneValues,
  };
}

export function sanitizeGeneratedObservation(text: string): string {
  if (!text) return '';
  return String(text)
    .replace(/^```[a-z]*\n?/i, '')
    .replace(/\n?```$/i, '')
    .replace(/^NB\s*:.*(?:\r?\n)+/gim, '')
    .replace(/\[À renseigner\]/g, '')
    .replace(/([:•]\s*)Champ vide\b/gi, '$1')
    .replace(/^\s*Champ vide\s*$/gim, '')
    .trim();
}

function formatCustomZonesForPlacement(
  placement: CustomPlacement,
  zoneValues: Record<string, string>,
  emptyFallback: string
): string[] {
  const cfg = getUserObservationSettings();
  const zones = cfg.customZones.filter((z) => z.placement === placement && z.includeInObservation);
  const blocks: string[] = [];
  zones.forEach((z) => {
    const raw = (zoneValues[z.id] ?? z.defaultValue ?? '').trim();
    const val = raw || emptyFallback;
    if (val) {
      blocks.push(`${z.title} :\n${val}`);
    }
  });
  return blocks;
}

const NORMAL_PHYSICAL_EXAM_BULLETS = {
  gen: [
    'Bon état général conservé, apyrétique.',
    'Absence de signes de déshydratation, de dénutrition ou de détresse vitale.',
  ],
  cardio: [
    'Bruits du cœur (B1, B2) réguliers, bien frappés, sans souffle ni bruit surajouté.',
    "Pouls périphériques perçus et symétriques, temps de recoloration cutanée < 3 secondes.",
    "Absence de turgescence jugulaire, de cyanose et d'œdèmes des membres inférieurs.",
  ],
  pulmo: [
    'Thorax symétrique avec ampliation thoracique normale et régulière.',
    'Murmure vésiculaire bien perçu et symétrique aux deux champs pulmonaires, sans râles ni sibilants.',
  ],
  abdo: [
    'Abdomen souple, dépressible et indolore à la palpation.',
    "Absence de défense, de contracture, de masse palpable ou d'hépatosplénomégalie.",
  ],
  neuro: [
    'Patient conscient, vigilant, score de Glasgow à 15/15 (E4V5M6).',
    'Paires crâniennes (I à XII) intactes ; pupilles égales et réactives à la lumière.',
    'Force musculaire conservée et symétrique aux 4 membres (5/5 MRC), tonus normal.',
    'Réflexes ostéotendineux présents et symétriques ; réflexe cutané plantaire en flexion (Babinski absent).',
    'Sensibilité, coordination et marche normales (signe de Romberg négatif), sans syndrome méningé.',
  ],
  gang: [
    "Aires ganglionnaires cervicales, sus-claviculaires, axillaires et inguinales libres, sans adénopathie palpable.",
  ],
};

function formatExamSubsystemBullets(rawValue: string, normalBullets: string[]): string[] {
  const cleaned = (rawValue || '').trim();
  if (!cleaned) {
    return normalBullets.map((line) => `  • ${line}`);
  }
  const parts = cleaned
    .split(/\s*\/\s*|\r?\n/)
    .map((item) => item.replace(/^[\s•-]+/, '').trim())
    .filter(Boolean);
  if (parts.length === 0) {
    return normalBullets.map((line) => `  • ${line}`);
  }
  return parts.map((line) => `  • ${line}`);
}

export function buildStrictObservationDraft(
  data: ReturnType<typeof collectFormDataForSkeleton>,
  options?: { leaveEmptyBlank?: boolean }
): string {
  const cfg = getUserObservationSettings();
  const emptyMarker = options?.leaveEmptyBlank ? '' : cfg.includeEmptyHyphens ? '-' : '';
  const f = (v: string) => (v && String(v).trim() ? String(v).trim() : emptyMarker);
  const zoneValues = data.customZoneValues || {};

  const renderSection = (key: ObservationSectionKey, title: string): string => {
    const heading = title.trim();

    if (key === 'identite') {
      const lines = [
        heading,
        `- Référence anonyme : ${f(data.anonymousCode)}`,
        `- Age : ${f(data.age)}`,
        `- Sexe : ${f(data.sexe)}`,
        `- Fratrie : ${f(data.fratrie)}`,
        `- Etat civil : ${f(data.etatcivil)}`,
        `- NSE : ${f(data.nse)}`,
        `- Profession : ${f(data.profession)}`,
        `- Niveau de scolarité : ${f(data.scolarite)}`,
        `- Nationalité : ${f(data.nationalite)}`,
        `- Religion : ${f(data.religion)}`,
        ...formatCustomZonesForPlacement('form_top', zoneValues, emptyMarker),
      ];
      return lines.join('\n');
    }

    if (key === 'motif') {
      return `${heading}\n${f(data.motif)}`;
    }

    if (key === 'atcd') {
      const lines = [
        heading,
        '➡ Personnels :',
        `  • Médicaux : ${f(data.atcdMed)}`,
        `  • Chirurgicaux : ${emptyMarker}`,
        `  • Psychiatriques : hospitalisations antérieures et suivi : ${f(data.atcdPsy)}`,
        `  • Habitudes toxiques : quantité et durée : ${f(data.atcdTox)}`,
        `  • Gyneco-obstetricaux : si femme : ${data.sexe === 'F' ? f(data.atcdGyneco) : 'Non applicable'}`,
        `  • Juridiques : ${emptyMarker}`,
        `➡ Familiaux : ${emptyMarker}`,
        ...formatCustomZonesForPlacement('atcd', zoneValues, emptyMarker),
      ];
      return lines.join('\n');
    }

    if (key === 'biographie') {
      return `${heading}\n${f(data.biographie)}`;
    }

    if (key === 'hdm') {
      const extra = formatCustomZonesForPlacement('hdm', zoneValues, emptyMarker);
      return [heading, f(data.hdm), ...extra].filter(Boolean).join('\n');
    }

    if (key === 'examen_psy') {
      const lines = [
        heading,
        '- TROUBLE DE LA PRESENTATION',
        `  • ${f(data.psyPres)}`,
        '- TROUBLES DES CONDUITES INSTINCTUELLES',
        `  • ${f(data.psyInst)}`,
        '- TROUBLES DES CONDUITES SOCIALES',
        `  • ${f(data.psySoc)}`,
        '- CONDUITES ADDICTIVES',
        `  • ${f(data.atcdTox)}`,
        '- TROUBLES DES FONCTIONS SUPERIEURES',
        `  • ${f(data.psyPens)}`,
        "- Trouble de l'expression des affects",
        `  • ${f(data.psyAff)}`,
        ...formatCustomZonesForPlacement('examen_psy', zoneValues, emptyMarker),
      ];
      return lines.join('\n');
    }

    if (key === 'examen_phy') {
      const lines = [
        heading,
        `- Constantes vitales : ${f(data.constantes)}`,
        '- État général :',
        ...formatExamSubsystemBullets(data.phyGen, NORMAL_PHYSICAL_EXAM_BULLETS.gen),
        '- Examen cardiovasculaire :',
        ...formatExamSubsystemBullets(data.phyCardio, NORMAL_PHYSICAL_EXAM_BULLETS.cardio),
        '- Examen pleuropulmonaire :',
        ...formatExamSubsystemBullets(data.phyPulmo, NORMAL_PHYSICAL_EXAM_BULLETS.pulmo),
        '- Examen abdominal :',
        ...formatExamSubsystemBullets(data.phyAbdo, NORMAL_PHYSICAL_EXAM_BULLETS.abdo),
        '- Examen neurologique :',
        ...formatExamSubsystemBullets(data.phyNeuro, NORMAL_PHYSICAL_EXAM_BULLETS.neuro),
        '- Aires ganglionnaires :',
        ...formatExamSubsystemBullets(data.phyGang, NORMAL_PHYSICAL_EXAM_BULLETS.gang),
        ...formatCustomZonesForPlacement('examen_phy', zoneValues, emptyMarker),
      ];
      return lines.join('\n');
    }

    // conclusion
    const lines = [
      heading,
      `- Résumé syndromique : ${emptyMarker}`,
      `- Discussion diagnostique : ${f(data.hypotheseDiag)}`,
      `- Arguments pour : ${f(data.hypothesePour)}`,
      `- Arguments contre : ${f(data.hypotheseContre)}`,
      `- Bilans paracliniques : ${f(data.paracliniqueDemande)}`,
      `- Résultats attendus : ${f(data.paracliniqueAttendus)}`,
      `- Conduite à tenir : ${f(data.traitement)}`,
      `- Évolution : ${emptyMarker}`,
      `- Surveillance : ${emptyMarker}`,
      `- Pronostic : ${emptyMarker}`,
      ...formatCustomZonesForPlacement('conclusion', zoneValues, emptyMarker),
    ];
    return lines.join('\n');
  };

  const renderedSections = cfg.sections
    .filter((sec) => sec.enabled)
    .map((sec) => renderSection(sec.key, sec.title));

  return [cfg.observationTitle || "L'observation en psychiatrie", ...renderedSections].join('\n\n');
}

export function buildObservationFromFormOrPatient(fallbackPatient: Partial<PatientRecord> | null = null): string {
  const data = collectFormDataForSkeleton(fallbackPatient);
  return buildStrictObservationDraft(data);
}

export function generateObservationText(): void {
  const draft = buildObservationFromFormOrPatient();
  setValue('field-obs-medicale', draft);
  showToast('Observation médicale générée selon le squelette');
}

function parseLegacySeriesText(raw: string): string[] {
  const txt = (raw || '').trim();
  if (!txt) return [];
  const lines = txt
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const numbered = lines.filter((l) => /^[1-3][.)\s:-]/.test(l));
  if (numbered.length >= 2) {
    return numbered.slice(0, 3).map((l) => l.replace(/^[1-3][.)\s:-]+\s*/, '').trim());
  }
  return [txt];
}

export function collectHypothesesSeriesFromForm(
  fallbackPatient: Partial<PatientRecord> | null = null
): HypothesisSeriesItem[] {
  const items: HypothesisSeriesItem[] = [1, 2, 3].map((idx) => ({
    diag: getValue(`field-hypothese-diag-${idx}`),
    pour: getValue(`field-hypothese-pour-${idx}`),
    contre: getValue(`field-hypothese-contre-${idx}`),
  }));

  const hasDomContent = items.some((it) => it.diag || it.pour || it.contre);
  if (hasDomContent || !fallbackPatient) {
    return items;
  }

  const savedSeries = fallbackPatient.clinicalDetails?.hypothesesSeries;
  if (Array.isArray(savedSeries) && savedSeries.some((s) => s?.diag || s?.pour || s?.contre)) {
    return [0, 1, 2].map((i) => ({
      diag: String(savedSeries[i]?.diag || '').trim(),
      pour: String(savedSeries[i]?.pour || '').trim(),
      contre: String(savedSeries[i]?.contre || '').trim(),
    }));
  }

  const legDiag = parseLegacySeriesText(fallbackPatient.hypotheseDiag || '');
  const legPour = parseLegacySeriesText(fallbackPatient.hypothesePour || '');
  const legContre = parseLegacySeriesText(fallbackPatient.hypotheseContre || '');
  return [0, 1, 2].map((i) => ({
    diag: legDiag[i] || '',
    pour: legPour[i] || '',
    contre: legContre[i] || '',
  }));
}

export function formatHypothesesSeriesStrings(
  series: HypothesisSeriesItem[],
  fallbackPatient: Partial<PatientRecord> | null = null
): { hypotheseDiag: string; hypothesePour: string; hypotheseContre: string } {
  const nonEmpty = series
    .map((it, idx) => ({ ...it, rank: idx + 1 }))
    .filter((it) => it.diag.trim() || it.pour.trim() || it.contre.trim());

  if (nonEmpty.length === 0) {
    return {
      hypotheseDiag: fallbackPatient?.hypotheseDiag || '',
      hypothesePour: fallbackPatient?.hypothesePour || '',
      hypotheseContre: fallbackPatient?.hypotheseContre || '',
    };
  }

  const hypotheseDiag = nonEmpty
    .filter((it) => it.diag.trim())
    .map((it) => `${it.rank}. ${it.diag.trim()}`)
    .join('\n');

  const hypothesePour = nonEmpty
    .filter((it) => it.pour.trim())
    .map((it) => `${it.rank}. ${it.diag.trim() ? `[${it.diag.trim()}] ` : ''}${it.pour.trim()}`)
    .join('\n');

  const hypotheseContre = nonEmpty
    .filter((it) => it.contre.trim())
    .map((it) => `${it.rank}. ${it.diag.trim() ? `[${it.diag.trim()}] ` : ''}${it.contre.trim()}`)
    .join('\n');

  return { hypotheseDiag, hypothesePour, hypotheseContre };
}

export function fillHypothesesSeriesIntoForm(
  series: HypothesisSeriesItem[] = [],
  legacy?: { diag?: string; pour?: string; contre?: string }
): void {
  const hasSeries = Array.isArray(series) && series.some((s) => s?.diag || s?.pour || s?.contre);
  const legDiag = hasSeries ? [] : parseLegacySeriesText(legacy?.diag || '');
  const legPour = hasSeries ? [] : parseLegacySeriesText(legacy?.pour || '');
  const legContre = hasSeries ? [] : parseLegacySeriesText(legacy?.contre || '');

  [0, 1, 2].forEach((i) => {
    const slot = i + 1;
    const item = hasSeries
      ? series[i] || { diag: '', pour: '', contre: '' }
      : {
          diag: legDiag[i] || '',
          pour: legPour[i] || '',
          contre: legContre[i] || '',
        };
    setValue(`field-hypothese-diag-${slot}`, item.diag || '');
    setValue(`field-hypothese-pour-${slot}`, item.pour || '');
    setValue(`field-hypothese-contre-${slot}`, item.contre || '');
  });
}

function parseJsonResponseSafely<T>(rawText: string): T | null {
  const cleaned = String(rawText || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return null;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function buildClinicalSummaryForReasoning(): {
  data: ReturnType<typeof collectFormDataForSkeleton>;
  summary: string;
  hasAnyClinicalData: boolean;
} {
  const data = collectFormDataForSkeleton();
  const psyParts = [data.psyPres, data.psyInst, data.psySoc, data.psyPens, data.psyAff]
    .filter(Boolean)
    .join(' ; ');
  const phyParts = [
    data.constantes ? `Constantes: ${data.constantes}` : '',
    data.phyGen ? `État général: ${data.phyGen}` : '',
    data.phyCardio ? `Cardiovasculaire: ${data.phyCardio}` : '',
    data.phyPulmo ? `Pleuropulmonaire: ${data.phyPulmo}` : '',
    data.phyAbdo ? `Abdominal: ${data.phyAbdo}` : '',
    data.phyNeuro ? `Neurologique: ${data.phyNeuro}` : '',
    data.phyGang ? `Ganglionnaire: ${data.phyGang}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const summary = [
    data.age || data.sexe ? `Terrain : ${data.age || 'âge non précisé'}, sexe ${data.sexe || 'non précisé'}` : '',
    data.motif ? `Motif d'hospitalisation : ${data.motif}` : '',
    data.hdm ? `Histoire de la maladie / notes cliniques : ${data.hdm}` : '',
    data.atcdMed ? `ATCD médicaux : ${data.atcdMed}` : '',
    data.atcdPsy ? `ATCD psychiatriques : ${data.atcdPsy}` : '',
    data.atcdTox ? `Habitudes toxiques : ${data.atcdTox}` : '',
    data.atcdGyneco ? `ATCD gynéco-obstétricaux : ${data.atcdGyneco}` : '',
    psyParts ? `Examen psychiatrique : ${psyParts}` : '',
    phyParts ? `Examen physique : ${phyParts}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const hasAnyClinicalData = Boolean(
    data.motif.trim() || data.hdm.trim() || psyParts.trim() || phyParts.trim() || data.atcdMed.trim() || data.atcdPsy.trim()
  );

  return { data, summary, hasAnyClinicalData };
}

export function suggestParacliniqueFromCourses(): void {
  const motif = getValue('field-motif').toLowerCase();
  const hdm = getValue('field-hdm').toLowerCase();
  const hyp = collectHypothesesSeriesFromForm()
    .map((h) => h.diag)
    .join(' ')
    .toLowerCase();
  const text = `${motif} ${hdm} ${hyp}`;

  let bilans =
    'NFS, plaquettes, VS/CRP, glycémie à jeun, ionogramme sanguin, urée/créatininémie, bilan hépatique (ASAT, ALAT, Gamma-GT), TSH/T3/T4, sérologie TPHA-VDRL, bandelette/ECBU.';
  let attendus =
    'Éliminer une pathologie organique, métabolique, infectieuse ou toxique pouvant mimer ou décompenser un trouble psychiatrique.';

  if (text.includes('alcool') || text.includes('éthyl') || text.includes('sevrage')) {
    bilans =
      'NFS (VGM), bilan hépatique (ASAT, ALAT, Gamma-GT, TP), ionogramme sanguin, magnésémie, phosphorémie, glycémie, vitamine B1 si disponible.';
    attendus =
      "Macrocytose ou élévation des Gamma-GT/ASAT en faveur d'une imprégnation éthylique chronique ; recherche de troubles hydro-électrolytiques ou hypoglycémie.";
  } else if (text.includes('crise') || text.includes('convuls') || text.includes('confusion') || text.includes('agitation')) {
    bilans =
      'Glycémie capillaire et veineuse, ionogramme sanguin (natrémie, calcémie), NFS, bilan rénal et hépatique, recherche de toxiques urinaires, EEG et TDM cérébral sans injection.';
    attendus =
      "Bilan normal en faveur d'un trouble psychiatrique aigu primaire, ou anomalie métabolique/lésionnelle/comitiale orientant vers une étiologie organique.";
  }

  setValue('field-paraclinique-demande', bilans);
  setValue('field-paraclinique-attendus', attendus);
  showToast('Bilans paracliniques proposés (mode local)');
}

export async function generateParacliniqueWithAI(): Promise<void> {
  const { data, summary, hasAnyClinicalData } = buildClinicalSummaryForReasoning();
  const series = collectHypothesesSeriesFromForm().filter((h) => h.diag.trim());
  if (!hasAnyClinicalData && series.length === 0) {
    showToast("Renseignez d'abord des signes cliniques ou une hypothèse diagnostique");
    return;
  }

  const apiKey = getValue('openrouter-api-key');
  if (!isServerSideGeminiSelected() && !apiKey) {
    suggestParacliniqueFromCourses();
    return;
  }

  const btn = $('btn-ai-paraclinique') as HTMLButtonElement | null;
  if (btn) btn.disabled = true;

  const odContext = getActiveDiagnosticOrientationsContext(
    data.motif,
    `${data.hdm} ${series.map((s) => s.diag).join(' ')}`
  );

  const systemPrompt = [
    'Tu es un clinicien senior expert en psychiatrie, neurologie et médecine interne.',
    'À partir des signes cliniques du patient et des hypothèses diagnostiques étiologiques, propose les bilans paracliniques pertinents à demander et les résultats attendus.',
    'Retourne UNIQUEMENT un objet JSON valide sans texte ni markdown : {"bilansDemande":"","bilansAttendus":""}',
    'RÈGLES :',
    '1. bilansDemande : liste claire et priorisée des examens biologiques, toxicologiques, électrophysiologiques ou d’imagerie pertinents pour confirmer ou éliminer les diagnostics étiologiques évoqués.',
    '2. bilansAttendus : interprétation attendue pour chaque examen selon les hypothèses étiologiques (ce qui oriente vers chaque étiologie ou élimine une cause organique).',
    '3. ZÉRO INVENTION : base-toi uniquement sur le tableau clinique fourni.',
    odContext.summaryPrompt || '',
  ]
    .filter(Boolean)
    .join('\n');

  const userPrompt = [
    summary,
    series.length
      ? `Hypothèses diagnostiques étiologiques retenues :\n${series
          .map((s, idx) => `${idx + 1}. ${s.diag}`)
          .join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  showToast('Génération des bilans paracliniques par IA...');
  try {
    const raw = await callSelectedAIProvider(systemPrompt, userPrompt);
    const parsed = parseJsonResponseSafely<{
      bilansDemande?: string;
      bilansAttendus?: string;
    }>(raw);

    if (!parsed || (!parsed.bilansDemande && !parsed.bilansAttendus)) {
      throw new Error('Réponse JSON invalide pour les bilans');
    }

    if (parsed.bilansDemande) setValue('field-paraclinique-demande', String(parsed.bilansDemande).trim());
    if (parsed.bilansAttendus) setValue('field-paraclinique-attendus', String(parsed.bilansAttendus).trim());
    showToast('Bilans paracliniques et résultats attendus générés par IA');
  } catch (err: unknown) {
    console.warn('Bilans AI fallback:', err);
    suggestParacliniqueFromCourses();
  } finally {
    if (btn) btn.disabled = false;
  }
}

export function generateDiagnosticHypothesesSection(): void {
  void generateDiagnosticHypothesesWithAI();
}

export async function generateDiagnosticHypothesesWithAI(): Promise<void> {
  const { data, summary, hasAnyClinicalData } = buildClinicalSummaryForReasoning();
  if (!hasAnyClinicalData) {
    showToast("Renseignez d'abord le motif, l'HDM ou des signes cliniques");
    return;
  }

  const odContext = getActiveDiagnosticOrientationsContext(
    data.motif,
    `${data.hdm} ${data.psyPres} ${data.psyPens}`
  );

  const applyLocalFallback = () => {
    const lowerMotif = (data.motif || '').toLowerCase();
    const matchingLibProto = getDynamicOdProtocolsFromLibrary().find(
      (p) =>
        p.motif.toLowerCase().includes(lowerMotif) ||
        lowerMotif.includes(p.motif.toLowerCase()) ||
        p.motsClesMg.some((k) => lowerMotif.includes(k.toLowerCase()))
    );
    const etios = matchingLibProto?.aide_memoire?.diagnostics_etiologiques || [];
    const fallbackSeries: HypothesisSeriesItem[] = [0, 1, 2].map((i) => ({
      diag: etios[i] || '',
      pour: i === 0 && summary ? `Signes positifs relevés : ${data.motif || data.hdm.slice(0, 140)}` : '',
      contre: i === 0 ? "Absence d'éléments paracliniques ou d'autres critères positifs non retrouvés à ce stade." : '',
    }));
    fillHypothesesSeriesIntoForm(fallbackSeries);
    showToast('Mode hors-ligne : hypothèses initialisées depuis le référentiel local');
  };

  const apiKey = getValue('openrouter-api-key');
  if (!isServerSideGeminiSelected() && !apiKey) {
    applyLocalFallback();
    return;
  }

  const btn = $('btn-ai-hypotheses') as HTMLButtonElement | null;
  if (btn) btn.disabled = true;

  const systemPrompt = [
    'Tu es un clinicien senior expert en psychiatrie, neurologie et médecine interne.',
    'Analyse les signes cliniques fournis et génère UNIQUEMENT un objet JSON valide sans texte ni markdown :',
    '{"hypotheses":[{"diag":"","pour":"","contre":""},{"diag":"","pour":"","contre":""},{"diag":"","pour":"","contre":""}],"bilansDemande":"","bilansAttendus":""}',
    'RÈGLES STRICTES :',
    '1. HYPOTHÈSES EN SÉRIE (3 maximum, classées de la plus probable #1 à la #3) : Uniquement des diagnostics ÉTIOLOGIQUES précis selon les signes cliniques les plus probables (jamais de phrase vague ni de simple répétition du motif).',
    '2. ARGUMENTS POUR (pour) : UNIQUEMENT les signes cliniques, évolutifs ou antécédents du DIAGNOSTIC POSITIF effectivement présents dans le dossier du patient.',
    '3. ARGUMENTS CONTRE (contre) : UNIQUEMENT l’ABSENCE de signes ou critères du DIAGNOSTIC POSITIF attendus pour cette étiologie (ou éléments cliniques discordants/absents dans les données fournies).',
    '4. BILANS PARACLINIQUES (bilansDemande & bilansAttendus) : Propose les examens complémentaires ciblés pour trancher entre ces 3 diagnostics étiologiques et les résultats attendus.',
    '5. ZÉRO INVENTION DE SIGNES : Ne prétends jamais qu’un signe absent est présent.',
    odContext.summaryPrompt || '',
  ]
    .filter(Boolean)
    .join('\n');

  showToast('Génération IA des 3 hypothèses étiologiques & bilans...');
  try {
    const raw = await callSelectedAIProvider(systemPrompt, summary);
    const parsed = parseJsonResponseSafely<{
      hypotheses?: Array<{ diag?: string; pour?: string; contre?: string }>;
      bilansDemande?: string;
      bilansAttendus?: string;
    }>(raw);

    const list = Array.isArray(parsed?.hypotheses) ? parsed.hypotheses : [];
    if (!parsed || list.length === 0) {
      throw new Error('Réponse JSON invalide pour les hypothèses');
    }

    const normalizedSeries: HypothesisSeriesItem[] = [0, 1, 2].map((i) => ({
      diag: String(list[i]?.diag || '').trim(),
      pour: String(list[i]?.pour || '').trim(),
      contre: String(list[i]?.contre || '').trim(),
    }));
    fillHypothesesSeriesIntoForm(normalizedSeries);

    // Remplir les bilans paracliniques uniquement s'ils sont encore vides
    if (!getValue('field-paraclinique-demande') && parsed.bilansDemande) {
      setValue('field-paraclinique-demande', String(parsed.bilansDemande).trim());
    }
    if (!getValue('field-paraclinique-attendus') && parsed.bilansAttendus) {
      setValue('field-paraclinique-attendus', String(parsed.bilansAttendus).trim());
    }

    showToast('3 hypothèses étiologiques générées par IA');
  } catch (err: unknown) {
    console.warn('Hypotheses AI error:', err);
    const msg = err instanceof Error ? err.message : 'Erreur IA';
    showToast(`Impossible de générer par IA (${msg})`);
  } finally {
    if (btn) btn.disabled = false;
  }
}

export function getSelectedAIProviderInfo(): {
  provider: string;
  model: string;
  externalApiKey: string;
} {
  const selection = $input('openrouter-model')?.value || 'google|gemini-4-hydrogen';
  const [provider, model] = selection.includes('|')
    ? selection.split('|')
    : ['openrouter', selection];
  return {
    provider,
    model,
    externalApiKey: getValue('openrouter-api-key'),
  };
}

export function isServerSideGeminiSelected(): boolean {
  return getSelectedAIProviderInfo().provider === 'google';
}

let observationAuthTokenProvider: () => Promise<string> = async () => '';

export function setObservationAuthTokenProvider(provider: () => Promise<string>): void {
  observationAuthTokenProvider = provider;
}

export async function callSelectedAIProvider(promptSystem: string, promptUser: string): Promise<string> {
  const apiKey = getValue('openrouter-api-key');
  const selection = $input('openrouter-model')?.value || 'google|gemini-4-hydrogen';
  const [provider, model] = selection.includes('|') ? selection.split('|') : ['openrouter', selection];

  try {
    localStorage.setItem(STORAGE_KEYS.apiModel, selection);
    if (apiKey) {
      localStorage.setItem(STORAGE_KEYS.apiKey, apiKey);
    }
  } catch {
    // ignore storage errors
  }

  if (provider === 'google') {
    const idToken = await observationAuthTokenProvider();
    if (!idToken) {
      throw new Error(
        "Connectez-vous avec un compte Firebase autorisé (Accès IA activé) pour utiliser Gemini côté serveur."
      );
    }
    const response = await fetch('/api/gemini/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        model,
        systemPrompt: promptSystem,
        userPrompt: promptUser,
      }),
    });
    const data = await parseApiJsonResponse<{ text?: string }>(response, 'serveur Gemini');
    const aiText = typeof data?.text === 'string' ? data.text : '';
    if (!aiText) {
      throw new Error("Réponse vide ou format inattendu de Gemini.");
    }
    return sanitizeGeneratedObservation(aiText);
  }

  if (!apiKey) {
    throw new Error(`Veuillez saisir votre clé API (${provider.toUpperCase()}) dans la barre en haut.`);
  }

  let url = '';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: 'system', content: promptSystem },
      { role: 'user', content: promptUser },
    ],
    temperature: 0.2,
  };

  if (provider === 'openrouter') {
    url = 'https://openrouter.ai/api/v1/chat/completions';
    headers['HTTP-Referer'] = window.location.origin;
    headers['X-Title'] = 'MedObs Hospital';
  } else if (provider === 'groq') {
    url = 'https://api.groq.com/openai/v1/chat/completions';
  } else if (provider === 'mistral') {
    url = 'https://api.mistral.ai/v1/chat/completions';
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const data = await parseApiJsonResponse<{
    choices?: Array<{ message?: { content?: string } }>;
  }>(response, provider.toUpperCase());

  const aiText = data?.choices?.[0]?.message?.content || '';
  if (!aiText) {
    throw new Error("Réponse vide ou format inattendu de l'API.");
  }

  return sanitizeGeneratedObservation(aiText);
}

export async function generateObservationWithAI(): Promise<void> {
  const apiKey = getValue('openrouter-api-key');
  const useServerGemini = isServerSideGeminiSelected();
  const formData = collectFormDataForSkeleton();
  const filledSkeleton = buildStrictObservationDraft(formData);
  const filledSkeletonForAI = buildStrictObservationDraft(formData, { leaveEmptyBlank: true });
  const cfg = getUserObservationSettings();

  if (!useServerGemini && !apiKey) {
    setValue('field-obs-medicale', filledSkeleton);
    showToast('Clé API externe absente : rédaction locale appliquée');
    return;
  }

  const sectionInstr = cfg.sections
    .filter((s) => s.enabled && s.instruction)
    .map((s) => `- ${s.title} ${s.instruction}`)
    .join('\n');

  const odContext = getActiveDiagnosticOrientationsContext(
    formData.motif,
    `${formData.hdm} ${formData.hypotheseDiag} ${formData.psyPres} ${formData.psyPens}`
  );

  const extraRules = [
    cfg.draftingStylePrompt.trim() ? `CONSIGNES PERSONNALISÉES DE L'UTILISATEUR :\n${cfg.draftingStylePrompt.trim()}` : '',
    sectionInstr ? `PRÉCISIONS PAR RUBRIQUE :\n${sectionInstr}` : '',
    odContext.summaryPrompt ? odContext.summaryPrompt : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const systemPrompt = extraRules
    ? `${AI_PROMPTS_CONFIG.observation.system}\n\n${extraRules}`
    : AI_PROMPTS_CONFIG.observation.system;

  showToast(
    odContext.matchedTitles.length > 0
      ? `Génération IA avec OD (${odContext.matchedTitles[0]})...`
      : 'Génération IA en cours...'
  );
  try {
    const aiText = await callSelectedAIProvider(
      systemPrompt,
      AI_PROMPTS_CONFIG.observation.buildUserPrompt(formData, filledSkeletonForAI)
    );
    setValue('field-obs-medicale', aiText);
    showToast(
      odContext.matchedTitles.length > 0
        ? `Observation générée via IA (OD : ${odContext.matchedTitles.join(', ')})`
        : 'Observation complète générée via IA'
    );
  } catch (err: unknown) {
    console.error('AI Error:', err);
    setValue('field-obs-medicale', filledSkeleton);
    const msg = err instanceof Error ? err.message : 'Erreur IA';
    showToast(`Rédaction locale appliquée (${msg})`);
  }
}

export function generateEvolutionText(): void {
  const jour = getValue('evo-jour-tag') || "J d'hospitalisation";
  const resume = getValue('evo-resume-text');
  const psy = [
    ...getCheckedValues('.evo-pres-chip'),
    getValue('evo-pres-free'),
    ...getCheckedValues('.evo-inst-chip'),
    getValue('evo-inst-free'),
    ...getCheckedValues('.evo-pens-chip'),
    getValue('evo-pens-free'),
    ...getCheckedValues('.evo-aff-chip'),
    getValue('evo-aff-free'),
  ]
    .filter(Boolean)
    .join(' ; ');

  const phy = [...getCheckedValues('.evo-phy-chip'), getValue('evo-phy-free')].filter(Boolean).join(' ; ');
  const cat = getValue('evo-cat-text');

  const text = [
    `${jour}${resume ? ' — ' + resume : ''}`,
    psy ? `Examen psychiatrique : ${psy}.` : '',
    phy ? `Examen physique & neurologique : ${phy}.` : '',
    cat ? `CAT / Traitement : ${cat}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  setValue('evo-presentation-text', text);
  showToast('Présentation de l’évolution générée');
}

export async function generateEvolutionWithAI(): Promise<void> {
  const apiKey = getValue('openrouter-api-key');
  const useServerGemini = isServerSideGeminiSelected();
  const jour = getValue('evo-jour-tag');
  const resume = getValue('evo-resume-text');
  const cat = getValue('evo-cat-text');
  const currentPres = getValue('evo-presentation-text');

  if (!useServerGemini && !apiKey) {
    generateEvolutionText();
    showToast('Clé API externe absente : rédaction locale appliquée');
    return;
  }

  const rawNotes = [jour, resume, currentPres, cat].filter(Boolean).join(' | ');
  if (!rawNotes) {
    showToast("Saisissez au moins quelques notes d'évolution avant de lancer l'IA");
    return;
  }

  const odContext = getActiveDiagnosticOrientationsContext(
    getValue('field-motif') || resume,
    `${currentPres} ${cat}`
  );
  const evoSystemPrompt = [
    'Tu es un assistant clinicien senior en psychiatrie et neurologie. Rédige une évolution journalière hospitalière concise, claire et structurée en français à partir des notes fournies.',
    odContext.summaryPrompt ? odContext.summaryPrompt : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  showToast("Rédaction de l'évolution par l'IA...");
  try {
    const aiEvo = await callSelectedAIProvider(
      evoSystemPrompt,
      `Jour : ${jour || 'Non précisé'}\nRésumé : ${resume || 'Non précisé'}\nNotes : ${currentPres || resume}\nCAT : ${cat || 'À préciser'}`
    );
    setValue('evo-presentation-text', aiEvo);
    showToast("Évolution rédigée par l'IA");
  } catch (err: unknown) {
    generateEvolutionText();
    const msg = err instanceof Error ? err.message : 'Erreur IA';
    showToast(`Rédaction locale appliquée (${msg})`);
  }
}

export function copyObservationForAI(): void {
  const txt = getValue('field-obs-medicale') || buildObservationFromFormOrPatient();
  navigator.clipboard?.writeText?.(txt);
  showToast("Observation copiée pour l'IA");
}

function isObservationHeadingLine(trimmedLine: string): boolean {
  if (/^(Identité|Motif d'hospitalisation|ATCD|Biographie|Histoire de la maladie|Examen psychiatrique|Examen physique|Conclusion)\s*:?$/i.test(trimmedLine)) {
    return true;
  }
  const cfg = getUserObservationSettings();
  return cfg.sections.some((s) => s.title.trim().toLowerCase() === trimmedLine.toLowerCase());
}

function exportWordHtmlFallback(title: string, content: string, filenameBase: string): void {
  const safeTitle = escapeHtml(title);
  const escaped = String(content || '')
    .split('\n')
    .map((line) => {
      const t = line.trim();
      if (!t) return '<p style="margin:4px 0;">&nbsp;</p>';
      if (isObservationHeadingLine(t)) {
        return `<h2 style="color:#0369a1;font-size:13pt;margin:14px 0 6px 0;border-bottom:1px solid #cbd5e1;padding-bottom:2px;">${escapeHtml(t)}</h2>`;
      }
      return `<p style="margin:3px 0;font-size:11pt;line-height:1.45;">${escapeHtml(line)}</p>`;
    })
    .join('');

  const wordHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${safeTitle}</title></head>
<body style="font-family:Calibri,Arial,sans-serif;color:#0f172a;margin:2cm;">
  <h1 style="text-align:center;color:#0c4a6e;font-size:16pt;margin-bottom:18px;">${safeTitle}</h1>
  ${escaped}
</body>
</html>`;
  const blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword;charset=utf-8' });
  saveAs(blob, `${filenameBase}.doc`);
}

export async function exportToWordDocx(
  customObsText: string | null = null,
  customPatient: Partial<PatientRecord> | null = null
): Promise<void> {
  let obsContent = customObsText || '';
  let anonCode = customPatient
    ? getAnonymousPatientLabel(customPatient)
    : getValue('field-anon-code') || generateAnonymousCodeFromId(undefined);
  const cfg = getUserObservationSettings();
  const docTitle = (cfg.observationTitle || 'OBSERVATION CLINIQUE EN PSYCHIATRIE').toUpperCase();

  if (!obsContent) {
    const currentText = getValue('field-obs-medicale');
    obsContent = currentText || buildObservationFromFormOrPatient();
    if (!currentText) setValue('field-obs-medicale', obsContent);
    anonCode = getValue('field-anon-code') || anonCode || 'Patient';
  }

  const safeBase = `Observation_${(anonCode || 'Patient').replace(/[^A-Za-z0-9_-]+/g, '_')}`.replace(
    /_+$/,
    ''
  );

  try {
    const lines = String(obsContent || '').split('\n');
    const children: Paragraph[] = [
      new Paragraph({
        text: docTitle,
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER,
        spacing: { after: 300 },
      }),
    ];

    for (const line of lines) {
      if (isObservationHeadingLine(line.trim())) {
        children.push(
          new Paragraph({
            text: line,
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 220, after: 90 },
          })
        );
      } else {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: line, font: 'Calibri', size: 22 })],
            spacing: { after: 80 },
          })
        );
      }
    }

    const docObj = new Document({ sections: [{ properties: {}, children }] });
    const blob = await Packer.toBlob(docObj);
    saveAs(blob, `${safeBase}.docx`);
    showToast('Fichier Word (.docx) téléchargé');
  } catch (err) {
    console.warn('Bascule export Word compatible :', err);
    exportWordHtmlFallback(docTitle, obsContent, safeBase);
    showToast('Fichier Word (.doc) téléchargé');
  }
}
