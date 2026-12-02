import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mail, CheckCircle2, AlertCircle, Sparkles, User, Check, Heart, Utensils, Calendar, MapPin, Lock, Phone, Download } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { RsvpGuest } from '../types';
import { saveRsvp, isFirebaseConfigured } from '../lib/firebase';

export default function RsvpForm() {
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [dietaryRequirements, setDietaryRequirements] = useState('');
  const [willAttend, setWillAttend] = useState<'yes' | 'no'>('yes');
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [submittedGuest, setSubmittedGuest] = useState<RsvpGuest | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const [showFloatingBtn, setShowFloatingBtn] = useState(true);
  const RSVP_DEADLINE = new Date('2026-12-05T00:00:00+03:00').getTime();
  const [deadlineClosed, setDeadlineClosed] = useState(() => Date.now() >= RSVP_DEADLINE);

  useEffect(() => {
    const updateDeadline = () => setDeadlineClosed(Date.now() >= RSVP_DEADLINE);
    updateDeadline();
    const timer = window.setInterval(updateDeadline, 1000);
    return () => window.clearInterval(timer);
  }, []);


  useEffect(() => {
    const handleScroll = () => {
      const rsvpSection = document.getElementById('rsvp-section');
      if (rsvpSection) {
        const rect = rsvpSection.getBoundingClientRect();
        if (rect.top < window.innerHeight && rect.bottom > 0) {
          setShowFloatingBtn(false);
        } else {
          setShowFloatingBtn(true);
        }
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleRsvpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (Date.now() >= RSVP_DEADLINE) { setDeadlineClosed(true); return; }

    const trimmedName = fullName.trim();

    if (!trimmedName) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    if (!phoneNumber.trim()) { setErrorMessage('Please enter your phone number.'); return; }
    setLoading(true);

    try {
      const newGuest: RsvpGuest = {
        id: 'rsvp-' + Date.now(),
        fullName: trimmedName,
        phoneNumber: phoneNumber.trim(),
        willAttend,
        adultsCount: willAttend === 'yes' ? 1 : 0,
        dietaryRequirements: dietaryRequirements.trim() || 'None',
        notes: notes.trim() || '',
        submittedAt: new Date().toISOString(),
      };

      const savedGuest = await saveRsvp(newGuest);

      setSubmittedGuest(savedGuest);
      setLoading(false);

      setFullName('');
      setPhoneNumber('');
      setDietaryRequirements('');
      setWillAttend('yes');
      setNotes('');

      window.dispatchEvent(new Event('rsvp_database_updated'));
    } catch (err) {
      console.error('Error in RSVP submission:', err);
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong saving your RSVP. Please try again.');
      setLoading(false);
    }
  };


  const downloadECard = () => {
    if (!submittedGuest?.eCardCode) return;
    const qrSvg = document.querySelector('#claris-allan-ecard-qr svg') as SVGSVGElement | null;
    if (!qrSvg) return;
    const qrMarkup = qrSvg.outerHTML.replace(/width=\"[^\"]*\"/g, 'width=220').replace(/height=\"[^\"]*\"/g, 'height=220');
    const escapeXml = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;').replace(/'/g, '&apos;');
    const name = escapeXml(submittedGuest.fullName);
    const svg = `<?xml version=\"1.0\" encoding=\"UTF-8\"?>
<svg xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" width=\"1200\" height=\"1600\" viewBox=\"0 0 1200 1600\">
<rect width=\"1200\" height=\"1600\" fill=\"#FDFBF7\"/>
<rect x=\"36\" y=\"36\" width=\"1128\" height=\"1528\" rx=\"42\" fill=\"none\" stroke=\"#D9C28B\" stroke-width=\"5\"/>
<text x=\"600\" y=\"170\" text-anchor=\"middle\" font-family=\"Georgia, serif\" font-size=\"50\" fill=\"#65785C\" letter-spacing=\"8\">WEDDING CELEBRATION</text>
<text x=\"600\" y=\"330\" text-anchor=\"middle\" font-family=\"Georgia, serif\" font-size=\"100\" fill=\"#2A2218\">Claris Bongo</text>
<text x=\"600\" y=\"440\" text-anchor=\"middle\" font-family=\"Georgia, serif\" font-size=\"65\" fill=\"#D9C28B\">&amp;</text>
<text x=\"600\" y=\"550\" text-anchor=\"middle\" font-family=\"Georgia, serif\" font-size=\"100\" fill=\"#2A2218\">Allan Wesonga</text>
<text x=\"600\" y=\"680\" text-anchor=\"middle\" font-family=\"Arial, sans-serif\" font-size=\"42\" fill=\"#65785C\">5 DECEMBER 2026</text>
<text x=\"600\" y=\"780\" text-anchor=\"middle\" font-family=\"Arial, sans-serif\" font-size=\"38\" fill=\"#2A2218\">DIGITAL ENTRY CARD</text>
<rect x=\"390\" y=\"840\" width=\"420\" height=\"420\" rx=\"24\" fill=\"#FFFFFF\" stroke=\"#A8B69A\" stroke-width=\"4\"/>
<g transform=\"translate(490 890) scale(1.0)\">${qrMarkup}</g>
<text x=\"600\" y=\"1340\" text-anchor=\"middle\" font-family=\"Arial, sans-serif\" font-size=\"40\" font-weight=\"bold\" fill=\"#33402F\">${name}</text>
<text x=\"600\" y=\"1420\" text-anchor=\"middle\" font-family=\"Arial, sans-serif\" font-size=\"30\" fill=\"#52634A\">Present this QR code at the gate. One-time entry scan.</text>
</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Claris-Allan-E-Card-${submittedGuest.fullName.replace(/[^a-z0-9]+/gi, '-')}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const scrollToRsvp = () => {
    const element = document.getElementById('rsvp-section');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      <section className="relative py-24 bg-[#FFFFFF] text-[#2A2218]" id="rsvp-section">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,_var(--tw-gradient-stops))] from-[#E8CF75]/10 via-transparent to-transparent pointer-events-none" />

        <div className="container mx-auto px-4 max-w-4xl relative z-10">
          {/* Section Header */}
          <div className="text-center mb-12">
            <span className="inline-block text-[#65785C] text-xs font-bold tracking-widest uppercase font-sans mb-2">
              Celebration Attendance
            </span>
            <h2 className="text-3xl md:text-5xl font-serif font-bold text-[#2A2218] mt-1 mb-4">Confirm Attendance</h2>
            <div className="w-24 h-1 bg-gradient-to-r from-transparent via-[#D9C28B] to-transparent mx-auto rounded-full" />
            <p className="text-[#574C3F] text-sm md:text-base mt-4 max-w-xl mx-auto italic font-serif leading-relaxed">
              Kindly RSVP by <span className="font-bold text-[#65785C] not-italic font-sans">4th December 2026</span> to help us prepare for your presence. Thank you!
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
            {/* Form Column */}
            <div className="md:col-span-6 bg-[#FDFBF7] border border-[#D9D0BC] p-6 sm:p-8 rounded-3xl shadow-lg">
              <div className="flex items-center justify-between mb-6 pb-3 border-b border-[#E5D7BC]">
                <h3 className="font-serif text-xl text-[#2A2218] flex items-center gap-2 font-bold">
                  <Mail className="w-5 h-5 text-[#65785C]" />
                  <span>RSVP Form</span>
                </h3>
                {isFirebaseConfigured ? (
                  <span className="text-[10px] text-[#65785C] font-sans font-bold uppercase tracking-wider">
                    Cloud Synced
                  </span>
                ) : (
                  <span className="text-[10px] text-[#6B5E4E] font-sans font-bold uppercase tracking-wider">
                    Setup Required
                  </span>
                )}
              </div>

              {deadlineClosed ? (
                <div className="py-10 px-5 bg-white border border-[#D9D0BC] rounded-2xl text-center space-y-3">
                  <div className="w-12 h-12 bg-[#F7F3E8] border border-[#E8CF75]/60 rounded-full flex items-center justify-center mx-auto text-[#65785C]">
                    <Lock className="w-5 h-5" />
                  </div>
                  <h4 className="font-serif text-xl font-bold text-[#2A2218]">RSVP Submissions Closed</h4>
                  <p className="text-sm text-[#574C3F] leading-relaxed">The deadline for RSVP submission is over. For any inquiries or requests, please contact the couple directly.</p>
                </div>
              ) : submittedGuest ? (
                <div className="py-6 px-4 bg-white border border-[#D9D0BC] rounded-2xl text-center space-y-4">
                  <div className="w-12 h-12 bg-[#F7F3E8] border border-[#E8CF75]/60 rounded-full flex items-center justify-center mx-auto text-[#65785C] shadow-xs">
                    <Lock className="w-5 h-5 text-[#65785C]" />
                  </div>
                  <div>
                    <h4 className="font-serif text-lg font-bold text-[#2A2218]">
                      Attendance Already Confirmed
                    </h4>
                    <p className="text-xs text-[#574C3F] font-sans mt-1.5 leading-relaxed max-w-sm mx-auto">
                      An RSVP has already been submitted for <span className="font-bold text-[#2A2218]">{submittedGuest.fullName}</span>.
                    </p>
                  </div>
                  <div className="p-3 bg-[#F7F3E8] border border-[#E5D7BC] rounded-xl text-[11px] text-[#574C3F] font-sans">
                    Your response has been recorded through this invitation. Please review your details carefully before submitting.
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRsvpSubmit} className="space-y-4" id="rsvp-wedding-form">
                  {/* 1. Full Names input */}
                  <div className="space-y-1.5">
                    <label className="text-xs uppercase tracking-widest text-[#6B4E18] font-sans font-bold flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-[#65785C]" />
                      <span>Full Names <span className="text-[#65785C]">*</span></span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Grace Moraa & Brian Otieno"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full bg-white border border-[#D9D0BC] focus:border-[#65785C] focus:ring-2 focus:ring-[#E8CF75]/20 rounded-xl px-4 py-3 text-sm text-[#2A2218] outline-none transition-all font-medium"
                    />
                    <p className="text-[11px] text-[#6B5E4E] font-sans">
                      Please enter the full name(s) of guest(s) attending.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs uppercase tracking-widest text-[#6B4E18] font-sans font-bold flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-[#65785C]" />Phone Number <span className="text-[#65785C]">*</span></label>
                    <input type="tel" required inputMode="tel" placeholder="07XX XXX XXX" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} className="w-full bg-white border border-[#D9D0BC] focus:border-[#65785C] focus:ring-2 focus:ring-[#E8CF75]/20 rounded-xl px-4 py-3 text-sm text-[#2A2218] outline-none transition-all font-medium" />
                    <p className="text-[11px] text-[#6B5E4E] font-sans">Each phone number can submit one RSVP only.</p>
                  </div>

                  {/* Attendance toggle */}
                  <div className="space-y-1.5 pt-1">
                    <label className="text-xs uppercase tracking-widest text-[#6B4E18] font-sans font-bold block">
                      Will you attend?
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setWillAttend('yes')}
                        className={`py-2.5 px-3 text-xs uppercase tracking-wider font-sans font-bold border rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          willAttend === 'yes'
                            ? 'bg-[#65785C] border-[#65785C] text-white shadow-sm'
                            : 'bg-white border-[#D9D0BC] text-[#574C3F] hover:border-[#65785C]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>Yes, attending</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setWillAttend('no')}
                        className={`py-2.5 px-3 text-xs uppercase tracking-wider font-sans font-bold border rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          willAttend === 'no'
                            ? 'bg-rose-50 border-rose-400 text-rose-800 shadow-xs'
                            : 'bg-white border-[#D9D0BC] text-[#6B5E4E] hover:text-[#2A2218]'
                        }`}
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Decline</span>
                      </button>
                    </div>
                  </div>

                  {/* 3. Dietary requirements */}
                  <div className="space-y-1.5 pt-1">
                    <label className="text-xs uppercase tracking-widest text-[#6B4E18] font-sans font-bold flex items-center gap-1">
                      <Utensils className="w-3.5 h-3.5 text-[#65785C]" />
                      <span>Any dietary requirements or allergies</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Vegetarian, Gluten-free, Nut allergy, None"
                      value={dietaryRequirements}
                      onChange={(e) => setDietaryRequirements(e.target.value)}
                      className="w-full bg-white border border-[#D9D0BC] focus:border-[#65785C] focus:ring-2 focus:ring-[#E8CF75]/20 rounded-xl px-4 py-3 text-sm text-[#2A2218] outline-none transition-all font-medium"
                    />
                  </div>

                  {/* Optional Message / Wishes */}
                  <div className="space-y-1.5 pt-1">
                    <label className="text-xs uppercase tracking-widest text-[#574C3F] font-sans font-bold block">
                      Warm Wishes for the Couple (Optional)
                    </label>
                    <textarea
                      placeholder="Leave a sweet congratulatory message for Claris & Allan..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={2}
                      className="w-full bg-white border border-[#D9D0BC] focus:border-[#65785C] focus:ring-2 focus:ring-[#E8CF75]/20 rounded-xl px-4 py-2.5 text-sm text-[#2A2218] outline-none transition-all resize-none font-medium"
                    />
                  </div>

                  {/* Errors display */}
                  {errorMessage && (
                    <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-xl flex items-start gap-2.5 text-xs text-rose-800 font-semibold leading-relaxed">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {/* Submit button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 mt-2 bg-gradient-to-r from-[#65785C] via-[#65785C] to-[#65785C] hover:from-[#6B4E18] hover:to-[#6B4E18] active:scale-98 disabled:opacity-50 text-white font-sans font-bold uppercase tracking-widest rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md hover:shadow-lg"
                  >
                    {loading ? (
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-[#F5E6C4]" />
                        <span className="tracking-widest">Submit RSVP</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

            {/* Confirmation / Info Column */}
            <div className="md:col-span-6 flex flex-col items-center">
              <AnimatePresence mode="wait">
                {submittedGuest ? (
                  <motion.div
                    key="success-card-state"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="w-full max-w-[400px] bg-white border border-[#D9D0BC] rounded-3xl p-6 sm:p-8 shadow-lg relative flex flex-col overflow-hidden text-center"
                  >
                    <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#D9C28B] via-[#65785C] to-[#D9C28B]" />

                    <div className="flex flex-col items-center mb-4 pb-4 border-b border-[#E5D7BC]">
                      <div className="w-12 h-12 bg-[#F7F3E8] border border-[#E8CF75]/60 text-[#65785C] rounded-full flex items-center justify-center mb-3 shadow-xs">
                        <CheckCircle2 className="w-6 h-6 text-[#65785C]" />
                      </div>
                      <h4 className="font-sans font-bold uppercase text-xs tracking-widest text-[#65785C]">RSVP Received!</h4>
                      <p className="text-sm text-[#2A2218] font-serif mt-1">
                        Thank you, <span className="font-bold text-[#65785C]">{submittedGuest.fullName}</span>!
                      </p>
                    </div>

                    <div className="space-y-3 text-left">
                      <div className="bg-[#F7F3E8] border border-[#E5D7BC] rounded-2xl p-4 space-y-2 text-xs">
                        <div className="flex items-center justify-between pb-2 border-b border-[#E5D7BC]">
                          <span className="text-[#6B4E18] font-sans uppercase text-[10px] font-bold">Full Name(s)</span>
                          <span className="font-bold text-[#2A2218]">{submittedGuest.fullName}</span>
                        </div>

                        <div className="flex items-center justify-between pb-2 border-b border-[#E5D7BC]">
                          <span className="text-[#6B4E18] font-sans uppercase text-[10px] font-bold">Attendance</span>
                          <span className="font-bold text-[#65785C]">
                            {submittedGuest.willAttend === 'yes' ? 'Attending with pleasure' : 'Regretfully decline'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="text-[#6B4E18] font-sans uppercase text-[10px] font-bold">Dietary / Allergies</span>
                          <span className="font-medium text-[#4A3F32] italic">
                            {submittedGuest.dietaryRequirements || 'None'}
                          </span>
                        </div>
                      </div>

                      {submittedGuest.notes && (
                        <div className="bg-[#FDFBF7] border border-[#E5D7BC] rounded-2xl p-3.5 text-center italic font-serif text-xs text-[#4A3F32]">
                          “{submittedGuest.notes}”
                        </div>
                      )}
                      {submittedGuest.eCardCode && submittedGuest.willAttend === 'yes' && (
                        <div className="mt-6 rounded-2xl border border-[#A8B69A] bg-[#F8FAF5] p-5 text-center">
                          <h4 className="font-serif text-lg font-bold text-[#33402F]">Your Digital Entry Card</h4>
                          <p className="text-xs text-[#52634A] mt-1">Keep this QR code and present it at the gate. It can be scanned only once.</p>
                          <div id="claris-allan-ecard-qr" className="bg-white inline-block p-3 rounded-xl mt-4 shadow-sm"><QRCodeSVG value={submittedGuest.eCardCode} size={190} level="H" includeMargin /></div>
                          <button type="button" onClick={downloadECard} className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#65785C] hover:bg-[#52634A] text-white font-sans font-bold text-xs uppercase tracking-wider py-3 px-4 shadow-sm transition-all"><Download className="w-4 h-4" />Download E-Card</button>
                          <p className="text-xs font-bold text-[#33402F] mt-3">{submittedGuest.fullName}</p>
                          <p className="text-[10px] text-[#52634A]">Entry token: {submittedGuest.eCardCode.slice(0,8).toUpperCase()}</p>
                        </div>
                      )}

                    </div>

                    <div className="mt-6 pt-4 border-t border-[#E5D7BC] text-center text-xs text-[#574C3F] space-y-2">
                      <p className="font-serif">We look forward to celebrating with you on 5th December 2026!</p>
                      <div className="text-[11px] text-[#6B4E18] font-sans font-medium bg-[#F7F3E8] py-2 px-3 rounded-lg border border-[#E5D7BC]">
                        Your response has been securely recorded through this invitation.
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="standard-info-state"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="w-full max-w-[400px] bg-white border border-[#D9D0BC] shadow-lg rounded-3xl p-8 flex flex-col items-center justify-center text-center space-y-6 relative overflow-hidden"
                  >
                    <div className="w-16 h-16 rounded-full bg-[#F7F3E8] border border-[#E8CF75]/60 flex items-center justify-center text-[#65785C] shadow-xs">
                      <Heart className="w-7 h-7 text-[#65785C] fill-[#E8CF75]/25" />
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-serif text-2xl text-[#2A2218] font-bold">Join Our Celebration</h4>
                      <p className="text-sm text-[#574C3F] font-serif leading-relaxed max-w-[280px] mx-auto">
                        Please confirm your presence with your full names so we can reserve your seat and cater to your preferences.
                      </p>
                    </div>

                    <div className="w-full bg-[#F7F3E8] border border-[#E5D7BC] rounded-2xl p-4 text-left space-y-2.5 text-xs text-[#4A3F32] font-sans">
                      <div className="flex items-center gap-2 text-[#2A2218] font-bold">
                        <Calendar className="w-4 h-4 text-[#65785C]" />
                        <span>Saturday, 5th December 2026</span>
                      </div>
                      <div className="flex items-center gap-2 text-[#2A2218] font-bold">
                        <MapPin className="w-4 h-4 text-[#65785C]" />
                        <span>Sunset Villas, Diani · Kwale County</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-[#574C3F] pt-1 border-t border-[#E5D7BC]">
                        Church ceremony at 9:00 AM · Reception at 1:30 PM.
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#E5D7BC] w-full text-[11px] text-[#65785C] uppercase tracking-widest font-sans font-extrabold">
                      Kindly RSVP by 4th December 2026
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* Floating Action Button */}
      <AnimatePresence>
        {showFloatingBtn && !deadlineClosed && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.3 }}
            className="fixed bottom-6 right-6 z-50 pointer-events-auto"
            id="floating-rsvp-button-wrapper"
          >
            <button
              onClick={scrollToRsvp}
              className="flex items-center gap-2.5 px-6 py-3.5 bg-[#65785C] hover:bg-[#6B4E18] border border-[#E8CF75] text-white font-sans font-bold text-xs uppercase tracking-wider rounded-full shadow-2xl active:scale-95 transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#F5E6C4]" />
              <span>Confirm Attendance</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
