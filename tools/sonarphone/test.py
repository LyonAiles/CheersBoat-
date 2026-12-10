"""Run the actual Java decoder tests without Android or downloaded dependencies."""
from pathlib import Path
import subprocess, tempfile
root=Path(__file__).resolve().parents[2]
with tempfile.TemporaryDirectory() as temp:
    tmp=Path(temp)
    source=(root/'app/src/unitTests/java/fr/nautic/test/SonarPhoneProtocolTest.java').read_text()
    source=source.replace('import org.junit.Test;','').replace('import static org.junit.Assert.*;','').replace('@Test ','')
    methods=['decodesMetresAndFeet','zeroAndOutOfRangeAreMissing','rejectsTruncatedAndUnknownPackets','discoveryMasterAndRequest','manualRangeAndBounds','metreBoundaryKeepsHundredths','tenthsFormatMatchesObservedSequence','batchesKeepEveryFrameAndOrder','batchOverloadRetainsShallowestFrame']
    helpers='''
 static void assertTrue(boolean b){if(!b)throw new AssertionError();}
 static void assertFalse(boolean b){assertTrue(!b);}
 static void assertNotNull(Object b){assertTrue(b!=null);}
 static void assertNull(Object b){assertTrue(b==null);}
 static void assertEquals(double a,double b,double e){assertTrue(Math.abs(a-b)<=e);}
 static void assertEquals(int a,int b){assertTrue(a==b);}
 static void assertArrayEquals(byte[] a,byte[] b){assertTrue(java.util.Arrays.equals(a,b));}
 public static void main(String[] args){SonarPhoneProtocolTest t=new SonarPhoneProtocolTest();CALLS System.out.println("PASS: SP200A wire format, metres/feet, invalid frames, no echo, master and checksum");}
 '''.replace('CALLS',''.join('t.'+m+'();' for m in methods))
    source=source[:source.rfind('}')]+helpers+'}'
    (tmp/'SonarPhoneProtocolTest.java').write_text(source)
    subprocess.run(['java','com.sun.tools.javac.Main','-d',temp,str(root/'app/src/main/java/fr/nautic/test/SonarPhoneProtocol.java'),str(root/'app/src/main/java/fr/nautic/test/SonarFrameBatch.java'),str(tmp/'SonarPhoneProtocolTest.java')],check=True)
    subprocess.run(['java','-cp',temp,'fr.nautic.test.SonarPhoneProtocolTest'],check=True)
