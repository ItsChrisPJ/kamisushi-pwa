import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BRANCHES,
  auditBranchTransferAnomalies,
  formatBranchOptionLabel,
  getActiveBranches,
  getBranchById,
  getDefaultBranch,
  groupBranchesForSelect,
  isValidChileanRut,
  normalizeWhatsappPhone,
  renderGroupedBranchOptionsHtml,
} from '../src/config/branches.ts';
import {
  calculateHaversineDistanceKm,
  findNearestBranch,
  getBranchOpenStatus,
  rankBranchesByDistance,
} from '../src/services/branch-locator.ts';

test('branches: catálogo real completo contiene 96 sucursales válidas y sin placeholders', () => {
  assert.equal(BRANCHES.length, 96);
  assert.equal(getActiveBranches().length, 96);

  const ids = new Set<string>();
  const slugs = new Set<string>();

  for (const branch of BRANCHES) {
    assert.ok(branch.id.length > 0);
    assert.equal(ids.has(branch.id), false, `ID duplicado: ${branch.id}`);
    assert.equal(slugs.has(branch.slug), false, `Slug duplicado: ${branch.slug}`);
    ids.add(branch.id);
    slugs.add(branch.slug);

    assert.equal(branch.isPlaceholderData, false, `Placeholder inesperado en ${branch.id}`);
    assert.ok(branch.name.startsWith('Kami Sushi '), `Nombre inválido: ${branch.name}`);
    assert.equal(/\u00a0/.test(branch.address), false, `Espacio NBSP en ${branch.id}`);
    assert.ok(branch.address.length > 3, `Dirección vacía en ${branch.id}`);

    // Coordenadas válidas dentro de Chile continental
    assert.ok(
      branch.coords.lat >= -56 && branch.coords.lat <= -17,
      `Latitud fuera de Chile en ${branch.id}: ${branch.coords.lat}`,
    );
    assert.ok(
      branch.coords.lng >= -76 && branch.coords.lng <= -66,
      `Longitud fuera de Chile en ${branch.id}: ${branch.coords.lng}`,
    );

    assert.match(
      branch.whatsappPhone,
      /^56\d{9,10}$/,
      `Teléfono inválido en ${branch.id}: ${branch.whatsappPhone}`,
    );
    if (branch.secondaryPhone) {
      assert.match(branch.secondaryPhone, /^56\d{9,10}$/);
    }

    assert.equal(/^\*/.test(branch.transferDetails.accountNumber), false);
    assert.ok(['Banco Itaú', 'Banco Santander', 'Banco Scotiabank'].includes(branch.transferDetails.bank));
    assert.equal(branch.transferDetails.accountType, 'Cuenta Corriente');
    assert.equal(branch.zone.includes('Zoona'), false, `Typo de zona en ${branch.id}`);
    assert.notEqual(branch.city, 'Valparaiso');
  }
});

test('nomenclatura: id y slug son idénticos, seguros para URL y sin colisiones de nombre', () => {
  for (const branch of BRANCHES) {
    assert.match(branch.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, `Slug inválido: ${branch.id}`);
    assert.equal(branch.slug, branch.id);
    assert.equal(branch.name, `Kami Sushi ${branch.shortName}`);
  }
  const names = BRANCHES.map((b) => b.name.toLocaleLowerCase('es-CL'));
  assert.equal(new Set(names).size, names.length);
});

test('nomenclatura: textos visibles sin espacios sobrantes, caracteres raros ni mayúsculas rotas', () => {
  for (const branch of BRANCHES) {
    for (const field of ['name', 'shortName', 'commune', 'city', 'zone', 'address'] as const) {
      const value = branch[field];
      const where = `${branch.id}.${field}: "${value}"`;
      assert.equal(value, value.trim().normalize('NFC'), where);
      assert.doesNotMatch(value, / {2}|[^\p{L}\p{N} .,#'()/-]/u, where);
      // Ni palabras en mayúsculas sostenidas ni palabras que empiecen en minúscula.
      for (const word of value.match(/[\p{L}\p{N}']+/gu) ?? []) {
        if (word.length < 2 || /\p{N}/u.test(word) || ['de', 'del', 'la', 'y'].includes(word)) {
          continue;
        }
        assert.notEqual(word, word.toLocaleUpperCase('es-CL'), where);
        assert.match(word, /^\p{Lu}/u, where);
      }
    }
  }
});

test('nomenclatura: comunas con tilde correcta y zonas con un único vocabulario', () => {
  const zones = new Set([
    'Zona Central',
    'Zona Norte',
    'Zona Sur',
    'Zona Oriente',
    'Zona Poniente',
    'Zona Costera',
  ]);
  const unaccented =
    /\b(Maipu|Conchali|Curacavi|Valparaiso|Concepcion|Concon|San Joaquin|Penalolen|Nunoa)\b/;

  for (const branch of BRANCHES) {
    assert.ok(zones.has(branch.zone), `Zona fuera de vocabulario en ${branch.id}: ${branch.zone}`);
    for (const value of [branch.shortName, branch.commune, branch.city, branch.address]) {
      assert.doesNotMatch(value, unaccented, `${branch.id}: ${value}`);
    }
  }
});

test('nomenclatura: direcciones en formato título sin alterar números ni códigos', () => {
  assert.equal(getBranchById('patiobuin')?.address, 'Av. Pdte Kennedy 817, Los Copahues, Buin');
  assert.equal(getBranchById('curacavi')?.address, "Ambrosio O'Higgins 980, Curacaví");
  assert.equal(getBranchById('sanpedro')?.address, 'Av. Los Aromos 1477, San Pedro de la Paz');
  assert.match(getBranchById('cerronavia')!.address, /7980 ST10, Depto B/);
  assert.match(getBranchById('penco')!.address, /Región del Biobío$/);
});

test('nomenclatura: cada <option> es única y no repite la comuna que ya está en el nombre', () => {
  const labels = BRANCHES.map(formatBranchOptionLabel);
  assert.equal(new Set(labels).size, labels.length);

  assert.equal(formatBranchOptionLabel(getBranchById('colina2')!), 'Colina 2');
  assert.equal(formatBranchOptionLabel(getBranchById('patioegana')!), 'Patio Egaña — Ñuñoa');
  assert.ok(renderGroupedBranchOptionsHtml().includes('>Lo Prado</option>'));
});

test('branches: normalizeWhatsappPhone limpia formatos con espacios, NBSP o sin prefijo 56', () => {
  assert.equal(normalizeWhatsappPhone('+56 9953 231 12'), '56995323112');
  assert.equal(normalizeWhatsappPhone('+56 2 3256 8342'), '56232568342');
  assert.equal(normalizeWhatsappPhone('2320 864 89'), '56232086489');
  assert.equal(normalizeWhatsappPhone('+56\u00a0229275396'), '56229275396');
});

test('branches: agrupación para <select> cubre 96 locales y ordena alfabéticamente cada <optgroup>', () => {
  const groups = groupBranchesForSelect();
  const totalGrouped = groups.reduce((acc, g) => acc + g.branches.length, 0);
  assert.equal(totalGrouped, 96);
  assert.ok(groups.some((g) => g.label === 'Santiago — Zona Poniente'));
  assert.ok(groups.some((g) => g.label === 'Concepción'));
  assert.ok(groups.some((g) => g.label === 'Valparaíso'));

  for (const group of groups) {
    const names = group.branches.map((b) => b.shortName);
    const sorted = [...names].sort((a, b) => a.localeCompare(b, 'es-CL'));
    assert.deepEqual(names, sorted, `Grupo desordenado: ${group.label}`);
  }

  const html = renderGroupedBranchOptionsHtml();
  assert.match(html, /<optgroup label="Santiago — Zona Poniente/);
  assert.match(html, /<option value="loprado">/);
  assert.match(html, /<option value="valdivia">/);
});

test('branches: Haversine y detección por GPS encuentran locales reales a lo largo de Chile', () => {
  const santiagoCentro = { lat: -33.434973, lng: -70.667537 };
  const providencia = { lat: -33.43943, lng: -70.62092 };
  const km = calculateHaversineDistanceKm(santiagoCentro, providencia);
  assert.ok(km > 3.5 && km < 5.5, `Distancia inesperada: ${km}`);

  assert.equal(findNearestBranch({ lat: -39.819, lng: -73.244 })?.nearest.branch.id, 'valdivia');
  assert.equal(findNearestBranch({ lat: -33.0175, lng: -71.5553 })?.nearest.branch.id, 'vinadelmar');
  assert.equal(findNearestBranch({ lat: -36.8177, lng: -73.0586 })?.nearest.branch.id, 'concepcion');
  assert.equal(findNearestBranch({ lat: -33.4394, lng: -70.6209 })?.nearest.branch.id, 'providencia');
});

test('branches: findNearestBranch excluye sucursales inactivas y rankBranchesByDistance maneja vacío', () => {
  const providencia = getBranchById('providencia')!;
  const marcoleta = getBranchById('marcoleta')!;
  const inactiveProvidencia = { ...providencia, isActive: false };

  const result = findNearestBranch(providencia.coords, [inactiveProvidencia, marcoleta]);
  assert.equal(result?.nearest.branch.id, 'marcoleta');
  assert.equal(rankBranchesByDistance(providencia.coords, [inactiveProvidencia]).length, 0);
});

test('branches: getDefaultBranch y getBranchById hacen fallback seguro', () => {
  const def = getDefaultBranch();
  assert.equal(def.id, 'loprado');
  assert.equal(getBranchById('no-existe'), null);
  assert.equal(getBranchById('quilicura')?.shortName, 'Quilicura');
});

test('branches: getBranchOpenStatus evalúa abierto y cerrado en America/Santiago', () => {
  const branch = getDefaultBranch();
  const openMoment = new Date('2026-11-30T17:00:00Z'); // 14:00 CLST
  assert.equal(getBranchOpenStatus(branch, openMoment).isOpen, true);

  const closedMorning = new Date('2026-11-30T12:00:00Z'); // 09:00 CLST
  const closedStatus = getBranchOpenStatus(branch, closedMorning);
  assert.equal(closedStatus.isOpen, false);
  assert.match(closedStatus.nextOpenText, /hoy a las 12:00/);
});

test('branches: validador Módulo 11 de RUT chileno detecta DV válidos e inválidos', () => {
  assert.equal(isValidChileanRut('76.821.189-2'), true);
  assert.equal(isValidChileanRut('76821189-2'), true);
  assert.equal(isValidChileanRut('77.186.656-5'), true);
  assert.equal(isValidChileanRut('77.226.738-K'), true);
  assert.equal(isValidChileanRut('77.281.593-k'), true);

  // La Serena tiene DV inválido en el origen (debería ser 7)
  assert.equal(isValidChileanRut('76469865-3'), false);
  assert.equal(isValidChileanRut('76469865-7'), true);
  assert.equal(isValidChileanRut(''), false);
  assert.equal(isValidChileanRut('0-0'), false);
  assert.equal(isValidChileanRut('abc-1'), false);
});

test('branches: auditoría bancaria verifica 88 sucursales y bloquea exactamente las 8 inconsistentes', () => {
  const expectedUnverified = [
    'elbosque2',
    'laflorida',
    'laflorida2',
    'lampa',
    'laserena',
    'patiocentro',
    'rancagua',
    'valdivia',
  ];

  const verified = BRANCHES.filter((b) => b.hasVerifiedTransferDetails);
  const unverified = BRANCHES.filter((b) => !b.hasVerifiedTransferDetails);

  assert.equal(verified.length, 88);
  assert.equal(unverified.length, 8);
  assert.deepEqual(unverified.map((b) => b.id).sort(), expectedUnverified);

  for (const branch of verified) {
    assert.ok(
      branch.transferDetails.accountNumber.trim().length > 0,
      `Sucursal verificada sin cuenta: ${branch.id}`,
    );
    assert.equal(
      isValidChileanRut(branch.transferDetails.rut),
      true,
      `Sucursal verificada con RUT inválido: ${branch.id}`,
    );
    assert.equal(branch.transferValidationWarning, undefined);
  }

  for (const branch of unverified) {
    assert.match(branch.transferValidationWarning ?? '', /pendientes de verificación/i);
  }

  const anomalies = auditBranchTransferAnomalies(BRANCHES);
  const byId = new Map(anomalies.map((a) => [a.branchId, a.reasons]));
  assert.deepEqual(byId.get('valdivia'), ['missing_account']);
  assert.deepEqual(byId.get('laserena'), ['invalid_rut_dv']);
  assert.ok(byId.get('patiocentro')?.includes('shared_account_conflict'));
  assert.ok(byId.get('rancagua')?.includes('shared_account_conflict'));
  assert.ok(byId.get('laflorida')?.includes('shared_account_conflict'));
  assert.ok(byId.get('laflorida2')?.includes('shared_account_conflict'));
  assert.ok(byId.get('lampa')?.includes('shared_rut_conflict'));
  assert.ok(byId.get('elbosque2')?.includes('shared_rut_conflict'));

  // Locales de la misma razón social y mismo RUT con cuentas distintas permanecen habilitados
  assert.equal(getBranchById('loprado')?.hasVerifiedTransferDetails, true);
  assert.equal(getBranchById('huechuraba')?.hasVerifiedTransferDetails, true);
  assert.equal(getBranchById('penalolen')?.hasVerifiedTransferDetails, true);
  assert.equal(getBranchById('penalolen2')?.hasVerifiedTransferDetails, true);
});

test('branches: tildes en apellidos de calles, etiquetas de Concepción y zona de Quinta Normal', () => {
  assert.equal(getBranchById('renca')?.address, 'Domingo Santa María 3259, Renca');
  assert.equal(getBranchById('penalolen')?.address, 'José Arrieta 6599, Peñalolén');
  assert.equal(getBranchById('cerrillos')?.address, 'Lo Errázuriz 2091, Cerrillos');
  assert.equal(getBranchById('puentealto2')?.address, 'Luis Matte Larraín 1360, Puente Alto');
  assert.equal(
    getBranchById('lagranja')?.address,
    'Cardenal Raúl Silva Henríquez 10002 B, La Granja',
  );
  assert.equal(getBranchById('colina2')?.address, 'General San Martín 041, Local 1, Colina');
  assert.equal(getBranchById('concepcion')?.address, 'Av. Manuel Rodríguez #497, Concepción');
  assert.equal(getBranchById('rancagua2')?.address, 'Samuel Román Rojas 853 Local 4, Rancagua');
  assert.equal(getBranchById('melipilla')?.address, 'Valdés 641, Local E, Melipilla');
  assert.equal(getBranchById('valdivia')?.address, 'Camilo Henríquez 892 Local 1, Valdivia');

  // Desambiguación de Concepción manteniendo slugs originales
  assert.equal(getBranchById('concepcion2')?.shortName, 'Concepción Centro (Orompello)');
  assert.equal(getBranchById('collao')?.shortName, 'Concepción Collao');
  assert.equal(
    formatBranchOptionLabel(getBranchById('concepcion2')!),
    'Concepción Centro (Orompello)',
  );
  assert.equal(formatBranchOptionLabel(getBranchById('collao')!), 'Concepción Collao');

  // Zona oficial reportada por la API para Quinta Normal
  assert.equal(getBranchById('quintanormal')?.zone, 'Zona Oriente');
});
