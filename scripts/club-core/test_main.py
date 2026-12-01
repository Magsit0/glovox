import unittest
from main import validate, normalize

class ContractTests(unittest.TestCase):
    def setUp(self):
        self.previous = dict(members=[], referral_codes=[], events=[])
        self.data = dict(members=[dict(id='m1')], referral_codes=[dict(id='FF1', member_id='m1')], events=[dict(id='e1',external_id='777904')])
    def test_normalization(self):
        self.assertEqual(normalize(' ffAbc '), 'FFABC')
    def test_valid(self):
        validate(self.data,self.previous)
    def test_duplicate_code(self):
        self.data['referral_codes'] *= 2
        with self.assertRaises(ValueError): validate(self.data,self.previous)
    def test_unknown_owner(self):
        self.data['referral_codes'][0]['member_id']='missing'
        with self.assertRaises(ValueError): validate(self.data,self.previous)
    def test_empty_source(self):
        self.data['events']=[]
        with self.assertRaises(ValueError): validate(self.data,self.previous)
    def test_hard_deletion(self):
        self.previous['members']=[dict(id='old')]
        with self.assertRaises(ValueError): validate(self.data,self.previous)
if __name__=='__main__': unittest.main()
