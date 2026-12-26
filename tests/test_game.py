import unittest
import sys
sys.path[:0] = ['assets/chess-1.11.2','web']
from game import *


def observed(b, line, identities=False):
    b = b.copy()
    for move in line.split():
        b.push_uci(move)
    return {s: dict(value=(position(b)[s] if identities else '#') if s in position(b) else '.',
                    confidence=.9) for s in NAMES}


class Tests(unittest.TestCase):
    def setUp(self):
        self.g = Game()
        self.g.act('setup')

    def play(self, line, fen=None, identity=False):
        g = self.g
        if fen:
            g.act('setup', fen)
        old = g.board.fen()
        lines, _ = g.predict(observed(g.board, line, identity))
        self.assertEqual(g.board.fen(), old)
        self.assertIn(line.split(), [x['moves'] for x in lines])
        g.act('confirm', line.split())

    def test_recovery(self):
        g = self.g
        self.play('e2e4 e7e5')
        g.act('reject')
        self.assertEqual(len(g.board.move_stack), 2)
        g.act('undo')
        g.act('correct', ['a1','?'])
        self.assertEqual(g.snapshot()['ids']['e4']['path'], ['e2','e4'])
        g.act('setup')
        self.assertIn('e4', Game(g.events).snapshot()['archives'][0])
        with self.assertRaises(ValueError):
            g.act('manual', ['e2e4','a1a5'])
        self.assertFalse(g.board.move_stack)

    def test_capture(self):
        self.play('e2e4 d7d5')
        o = observed(self.g.board, 'e4d5')
        self.assertFalse(self.g.predict(o, depth=1)[0])
        o['d5']['changed'] = True
        self.assertTrue(self.g.predict(o)[0])
        self.play('e4d5', identity=True)
        self.assertEqual(self.g.snapshot()['captured'][0]['piece'], 'p')

    def test_ep(self):
        self.play('e5d6', '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2')
        self.assertEqual(self.g.snapshot()['captured'][0]['path'], ['d5'])

    def test_castle(self):
        for color, rank in [('w','1'), ('b','8')]:
            for side, rook in [('g','f'), ('c','d')]:
                self.play('e'+rank+side+rank, 'r3k2r/8/8/8/8/8/8/R3K2R '+color+' KQkq - 0 1')
                self.assertEqual(len(self.g.snapshot()['ids'][rook+rank]['path']), 2)

    def test_promotion(self):
        for kind in 'nbrq':
            self.g.act('setup','4k3/P7/8/8/8/8/8/4K3 w - - 0 1')
            self.assertEqual(len(self.g.predict(observed(self.g.board,'a7a8q'))[0]),4)
            self.play('a7a8'+kind, identity=True)
            self.assertEqual(self.g.snapshot()['ids']['a8']['id'], 'WP_01')

    def test_abstain(self):
        o = observed(self.g.board, 'e2e4')
        for v in '?~!':
            o['e4']['value'] = v
            self.assertFalse(self.g.predict(o)[0])
        with self.assertRaises(ValueError):
            self.g.act('confirm',['e2e4'])
        self.assertFalse(self.g.predict({}, nodes=0)[0])
