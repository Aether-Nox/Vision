"""Replay independently read moves to expand the manual annotation."""
import sys, json
sys.path[:0]=['assets/chess-1.11.2','web']
from game import *
m=json.load(open('tests/manifest.json'))
g=Game()
g.act('setup')
for i in range(len(m['moves'])+1):
    if i:
        g.act('manual',[m['moves'][i-1]])
    print(json.dumps(position(g.board)))
