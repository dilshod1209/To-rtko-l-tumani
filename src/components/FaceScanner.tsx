import { useState, useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import { Camera, RefreshCw, CheckCircle, AlertTriangle, Scan } from 'lucide-react';

interface FaceScannerProps {
  userId: number;
  buildingId: number;
  buildingName: string;
  onVerificationComplete: () => void;
  onCancel: () => void;
}

export default function FaceScanner({
  userId,
  buildingId,
  buildingName,
  onVerificationComplete,
  onCancel
}: FaceScannerProps) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState<'idle' | 'scanning' | 'success' | 'failed'>('idle');
  const [feedbackMsg, setFeedbackMsg] = useState('Face ID skanerlashga tayyor');
  const [cameraPermission, setCameraPermission] = useState<boolean | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Initialize camera stream
  useEffect(() => {
    async function startCamera() {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: 400, height: 400 }
        });
        setStream(mediaStream);
        setCameraPermission(true);
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      } catch (err) {
        console.warn('Camera access denied or unavailable, using simulation mode:', err);
        setCameraPermission(false);
        setFeedbackMsg('Kamera ruxsati berilmadi. Simulyatsiya rejimidan foydalaniladi.');
      }
    }

    startCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const handleScan = () => {
    if (scanStatus === 'scanning' || scanStatus === 'success') return;

    setScanStatus('scanning');
    setFeedbackMsg('Yuz matritsasi tahlil qilinmoqda. Iltimos, qimirlamang...');

    // Simulate vector parsing and matching (approx 3 seconds)
    setTimeout(() => {
      // 95% chance of success for smooth UX
      const isSuccess = Math.random() < 0.95;

      if (isSuccess) {
        setScanStatus('success');
        setFeedbackMsg('Yuz muvaffaqiyatli tanildi! Davomat qayd etildi.');

        // Post verification to server
        fetch('/api/attendance/verify-face', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            buildingId,
            lat: 41.2783, // simulated verify lat
            lng: 69.2075  // simulated verify lng
          })
        })
          .then((res) => {
            if (res.ok) {
              setTimeout(() => {
                onVerificationComplete();
              }, 1800);
            } else {
              setScanStatus('failed');
              setFeedbackMsg('Server bilan aloqa xatosi.');
            }
          })
          .catch((err) => {
            console.error('Verify face error:', err);
            setScanStatus('failed');
            setFeedbackMsg('Serverga bog\'lanishda xatolik yuz berdi.');
          });
      } else {
        setScanStatus('failed');
        setFeedbackMsg('Yuzni aniqlab bo\'lmadi. Iltimos, yaxshi yorug\'likda qayta urinib ko\'ring.');
      }
    }, 2800);
  };

  const handleRetry = () => {
    setScanStatus('idle');
    setFeedbackMsg('Face ID skanerlashga tayyor');
  };

  return (
    <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex items-center justify-center p-4 z-[9999]">
      <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-100 flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4 text-white">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Scan className="w-5 h-5 animate-pulse" /> Face ID Tasdiqlash
          </h3>
          <p className="text-xs text-blue-100 mt-1">
            Obyekt: <strong className="text-white">{buildingName}</strong> hududi ichida davomatni yakunlash
          </p>
        </div>

        {/* Camera Container */}
        <div className="relative aspect-square w-full bg-slate-950 flex items-center justify-center overflow-hidden">
          {cameraPermission ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover scale-x-[-1]"
            />
          ) : (
            <div className="flex flex-col items-center justify-center p-8 text-center text-slate-400">
              <Camera className="w-16 h-16 text-slate-600 mb-3 stroke-1" />
              <p className="text-sm">Haqiqiy veb-kamera faol emas</p>
              <p className="text-xs text-slate-500 mt-1">
                Kamera ruxsati bloklangan yoki topilmadi. Tizim yuzni simulyatsiyali skanerlaydi.
              </p>
            </div>
          )}

          {/* Skanerlash to'ri animatsiyasi */}
          {scanStatus === 'scanning' && (
            <>
              <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 aspect-square border-2 border-dashed border-blue-400 rounded-full animate-ping pointer-events-none opacity-40" />
              <motion.div
                initial={{ top: '15%' }}
                animate={{ top: '85%' }}
                transition={{
                  duration: 1.5,
                  repeat: Infinity,
                  repeatType: 'reverse',
                  ease: 'easeInOut'
                }}
                className="absolute inset-x-4 h-0.5 bg-gradient-to-r from-transparent via-blue-400 to-transparent shadow-[0_0_8px_rgba(59,130,246,0.8)] z-20"
              />
              {/* Face mesh simulation dots */}
              <div className="absolute inset-0 bg-blue-500/5 backdrop-brightness-110 pointer-events-none" />
            </>
          )}

          {/* Success overlay */}
          {scanStatus === 'success' && (
            <div className="absolute inset-0 bg-emerald-950/80 flex flex-col items-center justify-center text-white z-30 p-6 text-center">
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 200, damping: 15 }}
              >
                <CheckCircle className="w-16 h-16 text-emerald-400 mb-3" />
              </motion.div>
              <h4 className="font-semibold text-lg">Muvaffaqiyatli!</h4>
              <p className="text-xs text-emerald-200 mt-1">Sizning davomatingiz tasdiqlandi.</p>
            </div>
          )}

          {/* Failed overlay */}
          {scanStatus === 'failed' && (
            <div className="absolute inset-0 bg-red-950/80 flex flex-col items-center justify-center text-white z-30 p-6 text-center">
              <motion.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
              >
                <AlertTriangle className="w-16 h-16 text-red-400 mb-3" />
              </motion.div>
              <h4 className="font-semibold text-lg">Xatolik!</h4>
              <p className="text-xs text-red-200 mt-1">Yuz mos tushmadi yoki matritsa xatosi.</p>
            </div>
          )}
        </div>

        {/* Footer info & Buttons */}
        <div className="p-6 bg-slate-50 border-t border-slate-100 flex flex-col gap-4">
          <div className="text-center">
            <p className="text-sm font-medium text-slate-700">{feedbackMsg}</p>
            {scanStatus === 'scanning' && (
              <p className="text-xs text-slate-400 mt-0.5">Biometrik ko'rsatkichlar solishtirilmoqda...</p>
            )}
          </div>

          <div className="flex gap-3 mt-2">
            {scanStatus === 'failed' ? (
              <button
                onClick={handleRetry}
                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 px-4 rounded-xl shadow-sm text-sm flex items-center justify-center gap-2 transition"
              >
                <RefreshCw className="w-4 h-4" /> Qayta urinish
              </button>
            ) : (
              <button
                disabled={scanStatus === 'scanning' || scanStatus === 'success'}
                onClick={handleScan}
                className={`flex-1 font-medium py-2.5 px-4 rounded-xl shadow-sm text-sm flex items-center justify-center gap-2 transition ${
                  scanStatus === 'scanning' || scanStatus === 'success'
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                <Scan className="w-4 h-4" /> Yuzni skanerlash
              </button>
            )}

            <button
              disabled={scanStatus === 'scanning'}
              onClick={onCancel}
              className="bg-white hover:bg-slate-100 text-slate-600 font-medium py-2.5 px-4 rounded-xl border border-slate-200 text-sm transition"
            >
              Bekor qilish
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
