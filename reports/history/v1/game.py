"""Authoritative rules. No camera or inference imports."""
import json
import time
from dataclasses import dataclass
import chess
import chess.pgn

NAMES = chess.SQUARE_NAMES


def position(board):
    return {NAMES[s]: p.symbol() for s, p in board.piece_map().items()}


def identities(board):
    ids, counts = {}, {}
    for square, piece in sorted(position(board).items()):
        kind = ('W' if piece.isupper() else 'B') + piece.upper()
        counts[kind] = counts.get(kind, 0) + 1
        ids[square] = dict(id=f"{kind}_{counts[kind]:02}", piece=piece, path=[square],
                           promotions=[], confidence="relative to confirmed setup")
    return ids


def trace(board, move, ids, captured):
    start, end = NAMES[move.from_square], NAMES[move.to_square]
    if board.is_capture(move):
        victim = end if not board.is_en_passant(move) else end[0] + start[1]
        captured.append(ids.pop(victim))
    if board.is_castling(move):
        a, b = ('h', 'f') if board.is_kingside_castling(move) else ('a', 'd')
        rook = ids[b + start[1]] = ids.pop(a + start[1])
        rook['path'].append(b + start[1])
    piece = ids[end] = ids.pop(start)
    piece['path'].append(end)
    if move.promotion:
        piece['piece'] = chess.Piece(move.promotion, board.turn).symbol()
        piece['promotions'].append([end, piece['piece']])


@dataclass(frozen=True)
class Evidence:
    value: str
    confidence: float
    changed: bool = False
    source: str = "unspecified"


def search(board, observations, depth=2, nodes=1500, budget=650, minimum=.7):
    """Only propose fully witnessed differences. Never fill unknown squares."""
    start = time.monotonic()
    before = position(board)
    known = {s: o for s, o in observations.items()
             if s in NAMES and o.value in '.#pbnrqkPBNRQK' and minimum <= o.confidence <= 1}
    def fits(v, p):
        return v == p or (v == '#' and p != '.')
    changes = {s for s, o in known.items() if not fits(o.value, before.get(s, '.'))}
    if not changes:
        return [], 'No supported transition'
    queue = [(board.copy(stack=False), [])]
    count = 0
    for _ in range(min(4, depth)):
        results, next_level = [], []
        for current, path in queue:
            moves = sorted(current.legal_moves, key=lambda m: (
                -sum(NAMES[s] in changes for s in (m.from_square, m.to_square)), m.uci()))
            for move in moves:
                count += 1
                if count > nodes or (time.monotonic() - start)*1000 > budget:
                    return results, 'Search incomplete • review manually'
                b = current.copy(stack=False)
                b.push(move)
                seq = path + [move.uci()]
                state = position(b)
                delta = {s for s in before.keys() | state.keys() if before.get(s) != state.get(s)}
                mismatch = {s for s, o in known.items() if not fits(o.value, state.get(s, '.'))}
                if not mismatch and delta and delta <= known.keys():
                    # Occupied-to-occupied transitions require evidence of replacement.
                    if all(s not in before or s not in state or known[s].changed or
                           known[s].value == state[s] for s in delta):
                        results.append(dict(moves=seq, fen=b.fen(en_passant='fen'),
                                            score=min(known[s].confidence for s in delta),
                                            unresolved=64-len(known)))
                elif len(mismatch) <= 4 * (depth-len(seq)):
                    next_level.append((b, seq))
        if results:
            return results, 'Review move' if len(results) == 1 else 'Ambiguous • choose a line'
        queue = next_level
    return [], 'No supported legal line'


class Game:
    def __init__(self, events=()):
        self.board = None
        self.events, self.pending, self.archives = [], [], []
        for event in events:
            self.act(**event)

    def act(self, action, value=None, at=None):
        if action == 'setup':
            b = chess.Board(value or chess.STARTING_FEN)
            if not b.is_valid():
                raise ValueError('Invalid chess position')
            if self.board is not None:
                self.archives.append(self.snapshot()['pgn'])
            self.board = b
        elif self.board is None:
            raise ValueError('Confirm a starting position first')
        elif action in ('manual', 'confirm'):
            if action == 'confirm' and value not in [p['moves'] for p in self.pending] and at is None:
                raise ValueError('Candidate expired')
            b = self.board.copy()
            if not value:
                raise ValueError('Enter a move')
            for uci in value:
                move = b.parse_uci(uci)
                if not move or b.is_game_over():
                    raise ValueError('Move unavailable')
                b.push(move)
            self.board = b
        elif action == 'undo':
            if not self.board.move_stack:
                raise ValueError('No move to undo')
            self.board.pop()
        elif action not in ('reject', 'correct', 'observe'):
            raise ValueError('Unknown action')
        self.pending = []
        self.events.append(dict(action=action, value=value, at=at or time.time()))

    def predict(self, observations, **limits):
        self.pending = []
        if self.board is None:
            return [], 'Confirm the initial position'
        self.pending, reason = search(self.board, {k: Evidence(**v) for k,v in observations.items()}, **limits)
        return self.pending, reason

    def snapshot(self):
        b = self.board
        if b is None:
            return dict(events=[], pieces={}, fen=None, pgn='')
        root = b.root()
        ids, captured = identities(root), []
        for move in b.move_stack:
            trace(root, move, ids, captured)
            root.push(move)
        previous = b.copy()
        if previous.move_stack:
            previous.pop()
        return dict(events=self.events, archives=self.archives, fen=b.fen(en_passant='fen'),
                    previous=previous.fen(en_passant='fen'), pieces=position(b), ids=ids, captured=captured,
                    pgn=str(chess.pgn.Game.from_board(b)), moves=[m.uci() for m in b.move_stack])


game = Game()


def dispatch(raw):
    global game
    req = json.loads(raw)
    action = req['action']
    if action == 'predict':
        lines, reason = game.predict(req['value'], **req['limits'])
        return json.dumps(dict(lines=lines, reason=reason))
    if action == 'restore':
        game = Game(req['value'])
    elif action == 'expire':
        game.pending = []
        return '{}'
    else:
        game.act(action, req.get('value'))
    return json.dumps(game.snapshot())
