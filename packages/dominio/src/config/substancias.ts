/**
 * Fase 33 (BL-18, D38) — Catálogo inicial de substâncias e classes para as alergias.
 *
 * O alerta da farmácia (A18) compara **códigos**: a alergia registrada com o código de uma
 * substância ou de uma classe, e o medicamento pelo princípio ativo e pela classe, lidos por este
 * catálogo. 👤 A lista inicial precisa da validação da farmácia (tarefa 33.0.1); o que não estiver
 * aqui é registrado como "não codificado" e continua conferido pelo texto (A10).
 *
 * Convenções:
 * - `codigo` estável (nunca muda depois de usado); classes começam com `classe:`;
 * - `nomes`: o nome mostrado primeiro, depois sinônimos e grafias (sem acento não importa);
 * - `classe`: o código da classe a que a substância pertence (alergia à classe pega a substância).
 */
import type { TipoAlergia } from '../types/paciente';

export interface Substancia {
  codigo: string;
  nomes: readonly [string, ...string[]];
  tipo: TipoAlergia;
  classe?: string;
}

const med = (codigo: string, nomes: Substancia['nomes'], classe?: string): Substancia => ({
  codigo,
  nomes,
  tipo: 'medicamento',
  ...(classe ? { classe } : {}),
});
const classe = (codigo: string, nomes: Substancia['nomes']): Substancia => ({
  codigo: `classe:${codigo}`,
  nomes,
  tipo: 'medicamento',
});

export const SUBSTANCIAS: readonly Substancia[] = [
  // Classes
  classe('penicilinas', ['Penicilinas', 'Penicilina', 'Betalactâmicos penicilínicos']),
  classe('cefalosporinas', ['Cefalosporinas', 'Cefalosporina']),
  classe('carbapenemicos', ['Carbapenêmicos', 'Carbapenêmico', 'Carbapenem']),
  classe('macrolideos', ['Macrolídeos', 'Macrolídeo']),
  classe('quinolonas', ['Quinolonas', 'Quinolona', 'Fluoroquinolonas']),
  classe('sulfonamidas', ['Sulfonamidas', 'Sulfa', 'Sulfas', 'Sulfonamida']),
  classe('glicopeptideos', ['Glicopeptídeos', 'Glicopeptídeo']),
  classe('aines', ['AINEs', 'AINE', 'Anti-inflamatórios não esteroides', 'Anti-inflamatórios']),
  classe('opioides', ['Opioides', 'Opioide', 'Opiáceos']),
  classe('benzodiazepinicos', ['Benzodiazepínicos', 'Benzodiazepínico']),
  classe('heparinas', ['Heparinas']),
  classe('corticoides', ['Corticoides', 'Corticosteroides']),
  classe('iecas', ['Inibidores da ECA', 'IECA']),

  // Antimicrobianos
  med('amoxicilina', ['Amoxicilina'], 'classe:penicilinas'),
  med('ampicilina', ['Ampicilina'], 'classe:penicilinas'),
  med(
    'benzilpenicilina',
    ['Benzilpenicilina', 'Penicilina G', 'Penicilina benzatina'],
    'classe:penicilinas',
  ),
  med('oxacilina', ['Oxacilina'], 'classe:penicilinas'),
  med('ceftriaxona', ['Ceftriaxona'], 'classe:cefalosporinas'),
  med('cefazolina', ['Cefazolina'], 'classe:cefalosporinas'),
  med('cefalexina', ['Cefalexina'], 'classe:cefalosporinas'),
  med('meropenem', ['Meropeném', 'Meropenem'], 'classe:carbapenemicos'),
  med('azitromicina', ['Azitromicina'], 'classe:macrolideos'),
  med('claritromicina', ['Claritromicina'], 'classe:macrolideos'),
  med('ciprofloxacino', ['Ciprofloxacino', 'Ciprofloxacina'], 'classe:quinolonas'),
  med('levofloxacino', ['Levofloxacino', 'Levofloxacina'], 'classe:quinolonas'),
  med('sulfametoxazol', ['Sulfametoxazol', 'Sulfametoxazol + trimetoprima'], 'classe:sulfonamidas'),
  med('sulfadiazina', ['Sulfadiazina', 'Sulfadiazina de prata'], 'classe:sulfonamidas'),
  med('vancomicina', ['Vancomicina'], 'classe:glicopeptideos'),

  // Analgésicos e anti-inflamatórios
  med('dipirona', ['Dipirona', 'Metamizol', 'Dipirona sódica']),
  med('paracetamol', ['Paracetamol', 'Acetaminofeno']),
  med('ibuprofeno', ['Ibuprofeno'], 'classe:aines'),
  med('cetoprofeno', ['Cetoprofeno'], 'classe:aines'),
  med('diclofenaco', ['Diclofenaco'], 'classe:aines'),
  med('naproxeno', ['Naproxeno'], 'classe:aines'),
  med('acido-acetilsalicilico', ['Ácido acetilsalicílico', 'AAS', 'Aspirina'], 'classe:aines'),
  med('morfina', ['Morfina'], 'classe:opioides'),
  med('fentanila', ['Fentanila', 'Fentanil'], 'classe:opioides'),
  med('tramadol', ['Tramadol'], 'classe:opioides'),
  med('codeina', ['Codeína'], 'classe:opioides'),

  // Outros medicamentos do estoque de exemplo
  med('midazolam', ['Midazolam'], 'classe:benzodiazepinicos'),
  med('diazepam', ['Diazepam'], 'classe:benzodiazepinicos'),
  med('heparina', ['Heparina'], 'classe:heparinas'),
  med('enoxaparina', ['Enoxaparina'], 'classe:heparinas'),
  med('hidrocortisona', ['Hidrocortisona'], 'classe:corticoides'),
  med('prednisona', ['Prednisona'], 'classe:corticoides'),
  med('dexametasona', ['Dexametasona'], 'classe:corticoides'),
  med('captopril', ['Captopril'], 'classe:iecas'),
  med('enalapril', ['Enalapril'], 'classe:iecas'),
  med('losartana', ['Losartana']),
  med('metoclopramida', ['Metoclopramida']),
  med('ondansetrona', ['Ondansetrona']),
  med('omeprazol', ['Omeprazol']),
  med('insulina', ['Insulina']),
  med('loratadina', ['Loratadina']),
  med('clopidogrel', ['Clopidogrel']),

  // Contrastes, látex e alimentos
  { codigo: 'contraste-iodado', nomes: ['Contraste iodado', 'Iodo', 'Iodados'], tipo: 'contraste' },
  { codigo: 'gadolinio', nomes: ['Gadolínio', 'Contraste de ressonância'], tipo: 'contraste' },
  { codigo: 'latex', nomes: ['Látex', 'Borracha natural'], tipo: 'latex' },
  { codigo: 'amendoim', nomes: ['Amendoim'], tipo: 'alimento' },
  { codigo: 'frutos-do-mar', nomes: ['Frutos do mar', 'Crustáceos', 'Camarão'], tipo: 'alimento' },
  { codigo: 'leite', nomes: ['Leite', 'Proteína do leite de vaca'], tipo: 'alimento' },
  { codigo: 'ovo', nomes: ['Ovo'], tipo: 'alimento' },
  { codigo: 'gluten', nomes: ['Glúten', 'Trigo'], tipo: 'alimento' },
];
