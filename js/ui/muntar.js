/**
 * ============================================================================
 * PROJECTE: demostra (Step Quiz, vanilla JS)
 * FITXER: js/ui/muntar.js
 * ROL: L'esglaó «Munta-ho» de teorema.html (entre Veure i Ordenar, només als
 *      teoremes que tenen el camp muntar): l'alumne munta la demostració sense
 *      paraules amb peces que arrossega, gira i encaixa. Quan les peces omplen
 *      una de les regions objectiu, surt «Fet!» i la frase del teorema; mai
 *      números ni toleràncies (decisió D3 de step-quiz-commons/docs/PECES.md).
 * ARQUITECTURA: Script clàssic (window.Muntar.munta(t, { quanFet }) i
 *      Muntar.mostrat() quan la pestanya es veu, per fer el gest).
 *      Les peces, el taulell i el gest són fitxers comuns de step-quiz-commons
 *      (js/motor/peces.js, js/ui/peces-svg.js, js/ui/gest.js, css/peces.css).
 *      Dades (data/teoremes/<id>.js → muntar): consigna, caixa [x0, y0, x1, y1],
 *      contorn (polígons que es dibuixen a sota), peces i solucio (en el mateix
 *      ordre: { forma | cel, classe }), objectius (llista de regions: n'hi ha
 *      prou amb omplir-ne una exactament) i fet. Unitats de la xarxa, y cap amunt.
 *      «Mostra-m'ho» anima les peces fins a la solució; això no compta com a fet.
 *      El gest surt una sola vegada per navegador (localStorage «demostra:v1:gest»).
 * DEPENDÈNCIES: Peces, PecesSVG, Gest, DemostraTextos, Comu
 * ============================================================================
 */
(function () {
    'use strict';
    var P = window.Peces,
        T = window.DemostraTextos,
        C = window.Comu;
    var $ = function (id) {
        return document.getElementById(id);
    };
    var CLAU_GEST = 'demostra:v1:gest';

    function forma(p) {
        return p.cel ? P.FORMES.poliomino(p.cel) : p.forma;
    }
    function peces(llista) {
        return llista.map(function (p, i) {
            return P.peca(forma(p), { id: 'p' + i, classe: p.classe || '' });
        });
    }
    var punts = function (pol) {
        return pol
            .map(function (q) {
                return q[0] + ',' + q[1];
            })
            .join(' ');
    };

    var st = null;

    function munta(t, op) {
        var m = t.muntar;
        if (!m) return;
        st = { t: t, m: m, quanFet: (op && op.quanFet) || function () {}, taulell: null, gestFet: false };
        C.posa($('consigna-muntar'), m.consigna);
        $('teclat-muntar').textContent = T.teclatMuntar;
        $('btn-desfes').textContent = T.desfes;
        $('btn-refes').textContent = T.refes;
        $('btn-comenca').textContent = T.tornaAComencar;
        $('btn-mostra').textContent = T.mostraMho;
        $('btn-desfes').addEventListener('click', function () {
            st.taulell.desfes();
        });
        $('btn-refes').addEventListener('click', function () {
            st.taulell.refes();
        });
        $('btn-comenca').addEventListener('click', function () {
            comenca();
            $('taulell').querySelector('.peca').focus();
        });
        $('btn-mostra').addEventListener('click', function () {
            st.taulell.posa(peces(m.solucio), { anima: true, causa: 'solucio' });
        });
        comenca();
    }

    function comenca() {
        var m = st.m;
        if (st.taulell) st.taulell.destrueix();
        $('taulell').textContent = '';
        st.taulell = window.PecesSVG.munta($('taulell'), {
            caixa: { x0: m.caixa[0], y0: m.caixa[1], x1: m.caixa[2], y1: m.caixa[3] },
            xarxa: 1,
            gir: 90,
            peces: peces(m.peces),
            marcaSolapaments: true,
            fons: function (g, el) {
                m.contorn.forEach(function (pol) {
                    el(
                        'polygon',
                        { 'class': 'muntar-contorn', 'points': punts(pol), 'vector-effect': 'non-scaling-stroke' },
                        g
                    );
                });
            },
            etiqueta: function (p, i) {
                return T.pecaDe(i + 1, m.peces.length);
            },
            quanCanvia: estat,
        });
        estat(st.taulell.peces(), null);
    }

    function missatge(parts, tipus) {
        var p = document.createElement('p');
        p.className = 'fb fb-' + tipus;
        parts.forEach(function (s, i) {
            if (i) p.appendChild(document.createTextNode(' '));
            p.appendChild(C.element('span', s));
        });
        $('fet-muntar').appendChild(p);
    }

    /** Després de cada canvi: botons, i si les peces omplen un objectiu, «Fet!». */
    function estat(ps, causa) {
        var m = st.m;
        $('btn-desfes').disabled = !st.taulell || !st.taulell.potDesfer();
        $('btn-refes').disabled = !st.taulell || !st.taulell.potRefer();
        $('fet-muntar').textContent = '';
        $('accions-muntar').textContent = '';
        var resolt = m.objectius.some(function (o) {
            return P.compara(ps, o).exacte;
        });
        if (!resolt) return;
        if (causa === 'solucio') missatge([T.muntarMostrat, m.fet], 'info');
        else {
            missatge([T.muntarFet, m.fet], 'be');
            st.quanFet();
        }
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn btn-principal';
        b.textContent = T.ordenaLa;
        b.addEventListener('click', function () {
            location.hash = 'ordenar';
        });
        $('accions-muntar').appendChild(b);
    }

    /** La pestanya ja es veu: la primera vegada (per navegador), la mà fa el gest. */
    function mostrat() {
        if (!st || st.gestFet || !window.Gest) return;
        st.gestFet = true;
        var ps = st.taulell.peces(),
            de = P.centre(P.vertexs(ps[0])),
            a = P.centre(st.m.objectius[0][0]);
        window.Gest.mostra($('taulell'), { de: de, a: a, pare: st.taulell.grups.sobre, radi: 0.4, clau: CLAU_GEST });
    }

    window.Muntar = { munta: munta, mostrat: mostrat };
})();
