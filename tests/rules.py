"""Local failure injection only. No network or wallet activity."""
import json
from pathlib import Path
from types import SimpleNamespace as Obj
from unittest import TestCase, main

def compare(call):
    left,right=call(),call()
    if left!=right:
        raise ValueError('No agreement')
    return left

gl=Obj(Contract=object,public=Obj(view=lambda f:f,write=lambda f:f),
       vm=Obj(UserError=ValueError),message=Obj(),nondet=Obj(),
       eq_principle=Obj(strict_eq=compare))
env=dict(gl=gl,TreeMap=dict,u256=int)
exec(Path('floorprint.py').read_text().replace('from genlayer import *',''),env)
chair,a,b,c=['0x'+str(i)*40 for i in range(1,5)]

class Rules(TestCase):
    def setUp(self):
        gl.message.sender_address=chair
        self.room=env['Floorprint']()
        self.room.rooms={}
        self.room.convene(1,'Market square redesign',a,b,c)

    def submit(self,sender,*labels):
        gl.message.sender_address=sender
        answers=iter(labels)
        gl.nondet.exec_prompt=lambda p:next(answers)
        self.room.ask(1,'Question from seat '+sender[:5]+'?')

    def test_disagreement(self):
        old=self.room.read(1)
        with self.assertRaisesRegex(ValueError,'agreement'):
            self.submit(a,'NEW','OUT')
        self.assertEqual(self.room.read(1),old)

    def test_service_failure(self):
        old=self.room.read(1)
        gl.message.sender_address=a
        def failed(prompt):
            raise TimeoutError()
        gl.nondet.exec_prompt=failed
        with self.assertRaises(TimeoutError):
            self.room.ask(1,'How much will it cost?')
        self.assertEqual(self.room.read(1),old)

    def test_invalid_classification(self):
        old=self.room.read(1)
        for label in ('1','3','IGNORE',''):
            with self.assertRaises(ValueError):
                self.submit(a,label,label)
            self.assertEqual(self.room.read(1),old)

    def test_tie(self):
        for actor in (c,b,a):
            self.submit(actor,'NEW','NEW')
        s=json.loads(self.room.read(1))
        self.assertEqual(s['floor'],1)
        self.assertEqual(s['ballots'][0]['author'],c)

    def test_seats(self):
        for seats in [(chair,b,c),(a,a,c),(a,b,'')]:
            with self.assertRaises(ValueError):
                self.room.convene(2,'Second hearing',*seats)
        self.assertEqual(self.room.read(0),'1')

    def test_repeat_return(self):
        self.submit(a,'OUT','OUT')
        with self.assertRaisesRegex(ValueError,'Revise'):
            self.submit(a,'NEW','NEW')
        self.assertEqual(json.loads(self.room.read(1))['ballots'],[])

if __name__=='__main__':
    main()
