import importlib.util, tempfile, unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('store',Path(__file__).parents[1]/'store.py');store=importlib.util.module_from_spec(spec);spec.loader.exec_module(store)
class StoreTest(unittest.TestCase):
 def test_conflicts_and_idempotent_operations(self):
  with tempfile.TemporaryDirectory() as folder:
   root=Path(folder);item={'id':'one','text':'Синтетическая установка','group':'negative','selected':False}
   first=store.apply({'action':'mutate','revision':0,'operations':[{'opid':'add1','kind':'add','item':item}]},root)
   self.assertEqual(len(first['items']),1)
   conflict=store.apply({'action':'mutate','revision':0,'operations':[{'opid':'del1','kind':'delete','id':'one'}]},root)
   self.assertTrue(conflict['conflict']);self.assertEqual(len(conflict['items']),1)
   delete=store.apply({'action':'mutate','revision':1,'operations':[{'opid':'del1','kind':'delete','id':'one'}]},root)
   replay=store.apply({'action':'mutate','revision':delete['revision'],'operations':[{'opid':'add1','kind':'add','item':item}]},root)
   self.assertEqual(replay['items'],[])
   self.assertEqual(store.apply({'action':'get'},root)['revision'],replay['revision'])
 def test_validation_is_atomic(self):
  with tempfile.TemporaryDirectory() as folder:
   root=Path(folder)
   with self.assertRaises(ValueError):store.apply({'action':'mutate','revision':0,'operations':[{'opid':'p1','kind':'parking','key':'first','text':'Текст'},{'opid':'bad','kind':'add','item':{'id':'bad','text':'x','group':'invalid','selected':True}}]},root)
   self.assertEqual(store.apply({'action':'get'},root)['parking']['first'],'')
 def test_two_parking_blocks_and_selection(self):
  with tempfile.TemporaryDirectory() as folder:
   root=Path(folder);ops=[{'opid':'a','kind':'add','item':{'id':'a','text':'Позитивная','group':'positive','selected':True}},{'opid':'s','kind':'select','id':'a','selected':False},{'opid':'p','kind':'parking','key':'first','text':'Первая'},{'opid':'p2','kind':'parking','key':'second','text':'Вторая'}]
   result=store.apply({'action':'mutate','revision':0,'operations':ops},root)
   self.assertFalse(result['items'][0]['selected']);self.assertEqual(result['parking'],{'first':'Первая','second':'Вторая'})
if __name__=='__main__':unittest.main()
