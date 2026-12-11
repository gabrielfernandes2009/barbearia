import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
        import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
        import { getFirestore, collection, addDoc, updateDoc, setDoc, doc, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

        // Configuração do ambiente
        const appId = typeof __app_id !== 'undefined' ? __app_id : 'barbearia-imperial-default';
        const firebaseConfig = typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : null;

        let db = null;
        let auth = null;
        let currentUser = null;
        let useLocalFallback = false;

        // Estado global sincronizado
        let allBookings = [];
        let activeServiceCategory = 'cabelo';
        let shopConfig = {
            name: 'Barbearia Imperial',
            whatsapp: '5511999999999',
            address: 'Av. Brasil, 1450 — Centro',
            hours: 'Terça a Sábado: 09h às 20h',
            instagram: '@barbeariaimperial',
            barbers: ['Arthur Valadares', 'Lucas Mendes', 'Rafael Costa'],
            ownerPin: '1234' // PIN padrão pré-definido
        };

        // Catálogo Padrão de Serviços
        const defaultServicesData = [
            {
                id: 'corte-imperial',
                category: 'cabelo',
                name: 'Corte Clássico / Degradê (Fade)',
                duration: '45 min',
                price: 55.00,
                description: 'Corte personalizado na tesoura ou máquina, lavagem revitalizante e finalização com pomada.'
            },
            {
                id: 'corte-tesoura',
                category: 'cabelo',
                name: 'Corte Tradicional na Tesoura',
                duration: '50 min',
                price: 65.00,
                description: 'Executado integralmente na tesoura para caimento natural, movimento e acabamento impecável.'
            },
            {
                id: 'acabamento-pezinho',
                category: 'cabelo',
                name: 'Acabamento & Contorno (Pezinho)',
                duration: '20 min',
                price: 25.00,
                description: 'Alinhamento preciso da nuca, costeletas e contornos na navalha com loção pós-barba.'
            },
            {
                id: 'corte-pai-filho',
                category: 'cabelo',
                name: 'Corte Pai & Filho',
                duration: '75 min',
                price: 95.00,
                description: 'Dois cortes completos com atendimento especial.'
            },
            {
                id: 'barboterapia-imperial',
                category: 'barba',
                name: 'Barboterapia com Toalha Quente',
                duration: '40 min',
                price: 45.00,
                description: 'Modelagem completa, esfoliação facial, toalha quente aromática, navalha e massagem relaxante.'
            },
            {
                id: 'barba-express',
                category: 'barba',
                name: 'Barba Alinhada Express',
                duration: '25 min',
                price: 35.00,
                description: 'Aparar e alinhar os fios na máquina e navalha, finalizado com óleo hidratante.'
            },
            {
                id: 'combo-realeza',
                category: 'combos',
                name: 'Combo Completo (Cabelo + Barba)',
                duration: '80 min',
                price: 90.00,
                description: 'Corte completo + Barboterapia com toalha quente + bebida cortesia.'
            },
            {
                id: 'combo-vip',
                category: 'combos',
                name: 'Combo VIP (Cabelo + Barba + Sobrancelha)',
                duration: '90 min',
                price: 105.00,
                description: 'Visual renovado por completo com alinhamento de sobrancelha na navalha.'
            },
            {
                id: 'camuflagem-fios',
                category: 'combos',
                name: 'Pigmentação / Camuflagem de Fios',
                duration: '40 min',
                price: 60.00,
                description: 'Tonalização sutil e natural para cabelo ou barba.'
            },
            {
                id: 'limpeza-facial',
                category: 'combos',
                name: 'Limpeza Facial & Sobrancelha',
                duration: '30 min',
                price: 40.00,
                description: 'Máscara purificante facial e design masculino natural de sobrancelhas.'
            }
        ];

        let servicesData = [...defaultServicesData];
        const availableTimes = ['09:00', '10:00', '11:00', '13:30', '14:30', '15:30', '16:30', '17:30', '18:30', '19:30'];

        let bookingState = {
            serviceId: 'combo-realeza',
            barber: 'Sem Preferência',
            date: '',
            time: '',
            clientName: '',
            clientPhone: ''
        };

        // ==========================================
        // UTILITÁRIOS GERAIS
        // ==========================================
        function formatCurrency(value) {
            return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
        }

        function normalizePhone(phone) {
            return String(phone || '').replace(/\D/g, '');
        }

        function formatPhoneDisplay(raw) {
            const digits = normalizePhone(raw);
            const local = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits;
            if (local.length === 11) {
                return `(${local.slice(0,2)}) ${local.slice(2,7)}-${local.slice(7)}`;
            }
            if (local.length === 10) {
                return `(${local.slice(0,2)}) ${local.slice(2,6)}-${local.slice(6)}`;
            }
            return raw;
        }

        function formatWhatsAppLinkNumber(raw) {
            const digits = normalizePhone(raw);
            if (!digits) return '5511999999999';
            return digits.startsWith('55') ? digits : `55${digits}`;
        }

        function formatDateBR(dateStr) {
            if (!dateStr) return '';
            const [y, m, d] = dateStr.split('-');
            return `${d}/${m}/${y}`;
        }

        function getTodayISO() {
            const today = new Date();
            const yyyy = today.getFullYear();
            const mm = String(today.getMonth() + 1).padStart(2, '0');
            const dd = String(today.getDate()).padStart(2, '0');
            return `${yyyy}-${mm}-${dd}`;
        }

        function showToast(message, type = 'success') {
            const container = document.getElementById('toast-container');
            const toast = document.createElement('div');
            
            const colors = {
                success: 'bg-emerald-950/95 border-emerald-500/50 text-emerald-200',
                error: 'bg-red-950/95 border-red-500/50 text-red-200',
                info: 'bg-imperial-charcoal/95 border-imperial-gold/50 text-imperial-offwhite'
            };

            const icons = {
                success: 'fa-circle-check text-emerald-400',
                error: 'fa-circle-exclamation text-red-400',
                info: 'fa-crown text-imperial-gold'
            };

            toast.className = `pointer-events-auto p-4 rounded-xl border shadow-2xl backdrop-blur-md flex items-center gap-3 text-xs sm:text-sm transition-all duration-300 translate-y-2 opacity-0 ${colors[type] || colors.info}`;
            toast.innerHTML = `
                <i class="fa-solid ${icons[type] || icons.info} text-base shrink-0"></i>
                <span class="font-medium">${message}</span>
            `;

            container.appendChild(toast);
            requestAnimationFrame(() => {
                toast.classList.remove('translate-y-2', 'opacity-0');
            });

            setTimeout(() => {
                toast.classList.add('opacity-0', 'translate-y-2');
                setTimeout(() => toast.remove(), 300);
            }, 4000);
        }

        // ==========================================
        // BANCO DE DADOS: FIREBASE + FALLBACK LOCAL
        // ==========================================
        function loadLocalFallbackData() {
            useLocalFallback = true;
            try {
                const savedCfg = localStorage.getItem(`barbearia_cfg_${appId}`);
                if (savedCfg) {
                    const parsed = JSON.parse(savedCfg);
                    shopConfig = { ...shopConfig, ...parsed };
                    if (Array.isArray(parsed.services) && parsed.services.length > 0) {
                        servicesData = parsed.services;
                    }
                }

                const savedBookings = localStorage.getItem(`barbearia_bookings_${appId}`);
                if (savedBookings) allBookings = JSON.parse(savedBookings);
            } catch (e) {
                console.warn('Fallback local iniciado.');
            }
            refreshServicesUI();
            applyShopConfigToUI();
            renderTimeSlots();
            updateBookingSummary();
        }

        function saveLocalFallbackData() {
            try {
                localStorage.setItem(`barbearia_cfg_${appId}`, JSON.stringify({ ...shopConfig, services: servicesData }));
                localStorage.setItem(`barbearia_bookings_${appId}`, JSON.stringify(allBookings));
            } catch (e) {}
        }

        async function initDatabase() {
            if (!firebaseConfig) {
                loadLocalFallbackData();
                return;
            }

            try {
                const app = initializeApp(firebaseConfig);
                auth = getAuth(app);
                db = getFirestore(app);

                if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
                    await signInWithCustomToken(auth, __initial_auth_token);
                } else {
                    await signInAnonymously(auth);
                }

                onAuthStateChanged(auth, (user) => {
                    if (user) {
                        currentUser = user;
                        subscribeToConfigAndBookings();
                    }
                });
            } catch (error) {
                console.warn('Usando modo local de segurança:', error);
                loadLocalFallbackData();
            }
        }

        function subscribeToConfigAndBookings() {
            if (!currentUser || !db) return;

            // 1. Escutar configurações da barbearia em tempo real
            const configDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'config_barbearia', 'geral');
            onSnapshot(configDocRef, async (docSnap) => {
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    shopConfig = {
                        ...shopConfig,
                        ...data,
                        barbers: Array.isArray(data.barbers) && data.barbers.length > 0 ? data.barbers : shopConfig.barbers,
                        ownerPin: data.ownerPin ? String(data.ownerPin) : '1234'
                    };
                    if (Array.isArray(data.services) && data.services.length > 0) {
                        servicesData = data.services;
                    }
                    if (!data.ownerPin) {
                        try {
                            await setDoc(configDocRef, { ownerPin: '1234' }, { merge: true });
                        } catch (e) {}
                    }
                } else {
                    shopConfig.ownerPin = '1234';
                    try {
                        await setDoc(configDocRef, { ...shopConfig, services: servicesData }, { merge: true });
                    } catch (e) {}
                }
                refreshServicesUI();
                applyShopConfigToUI();
                renderTimeSlots();
                updateBookingSummary();
                if (!document.getElementById('owner-panel-modal').classList.contains('hidden')) {
                    renderAdminServicesList();
                }
            }, (err) => {
                console.error('Erro ao ler configurações:', err);
            });

            // 2. Escutar agendamentos em tempo real
            const bookingsRef = collection(db, 'artifacts', appId, 'public', 'data', 'agendamentos');
            onSnapshot(bookingsRef, (snapshot) => {
                const list = [];
                snapshot.forEach((d) => list.push({ id: d.id, ...d.data() }));

                list.sort((a, b) => {
                    const dtA = `${a.date || ''}T${a.time || ''}`;
                    const dtB = `${b.date || ''}T${b.time || ''}`;
                    return dtA.localeCompare(dtB);
                });

                allBookings = list;
                renderTimeSlots();
                updateBookingSummary();

                if (!document.getElementById('my-bookings-modal').classList.contains('hidden')) {
                    const phoneVal = document.getElementById('search-client-phone').value;
                    if (normalizePhone(phoneVal).length >= 8) searchClientBookings(true);
                }

                if (!document.getElementById('owner-panel-modal').classList.contains('hidden')) {
                    renderAdminPanel();
                }
            }, (err) => {
                console.error('Erro ao ler agendamentos:', err);
            });
        }

        // ==========================================
        // ATUALIZAÇÃO DINÂMICA DA INTERFACE (CONFIG DO DONO)
        // ==========================================
        function applyShopConfigToUI() {
            const brandUpper = shopConfig.name.toUpperCase();
            document.getElementById('page-title').textContent = `${shopConfig.name} | Agendamento Online`;
            document.getElementById('header-brand-name').textContent = brandUpper;
            document.getElementById('hero-badge-name').textContent = `${shopConfig.name} • Estilo & Precisão`;
            document.getElementById('map-brand-name').textContent = shopConfig.name;
            document.getElementById('footer-brand-name').textContent = brandUpper;
            document.getElementById('footer-copyright-name').textContent = shopConfig.name;
            document.getElementById('panel-header-brand').textContent = `Painel • ${shopConfig.name}`;

            // Endereço, Horário, WhatsApp e Instagram
            document.getElementById('contact-address').textContent = shopConfig.address;
            document.getElementById('map-address').textContent = shopConfig.address;
            document.getElementById('map-google-link').href = `https://maps.google.com/?q=${encodeURIComponent(shopConfig.address)}`;
            document.getElementById('contact-hours').textContent = shopConfig.hours;

            const formattedPhone = formatPhoneDisplay(shopConfig.whatsapp);
            const waNumber = formatWhatsAppLinkNumber(shopConfig.whatsapp);
            document.getElementById('contact-whatsapp').textContent = formattedPhone;
            document.getElementById('contact-whatsapp-btn').href = `https://wa.me/${waNumber}`;
            document.getElementById('floating-whatsapp-btn').href = `https://wa.me/${waNumber}?text=${encodeURIComponent(`Olá, ${shopConfig.name}! Gostaria de tirar uma dúvida.`)}`;

            // Alerta no painel do dono caso WhatsApp ainda seja o padrão de demonstração
            const waAlert = document.getElementById('default-wa-alert');
            if (waAlert) {
                waAlert.classList.toggle('hidden', normalizePhone(shopConfig.whatsapp) !== '5511999999999');
            }

            // Instagram dinâmico
            const instaHandle = (shopConfig.instagram || '@barbeariaimperial').trim();
            const instaClean = instaHandle.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '');
            document.getElementById('contact-instagram-label').textContent = instaHandle.startsWith('@') ? instaHandle : `@${instaClean}`;
            document.getElementById('contact-instagram-btn').href = `https://instagram.com/${instaClean}`;

            // Renderizar Equipe Dinâmica
            renderTeamSection();

            // Renderizar Seletor de Barbeiros no Agendamento
            renderBookingBarberSelector();

            // Atualizar Filtro de Barbeiros no Painel Admin
            const adminBarberSelect = document.getElementById('admin-filter-barber');
            if (adminBarberSelect) {
                const currentVal = adminBarberSelect.value || 'todos';
                adminBarberSelect.innerHTML = `
                    <option value="todos">Todos os Profissionais</option>
                    ${shopConfig.barbers.map(b => `<option value="${b}">${b}</option>`).join('')}
                    <option value="Sem Preferência">Sem Preferência</option>
                `;
                adminBarberSelect.value = currentVal;
            }
        }

        function refreshServicesUI() {
            filterServices(activeServiceCategory);
            const selectEl = document.getElementById('booking-service');
            if (selectEl) {
                if (!servicesData.some(s => s.id === bookingState.serviceId) && servicesData.length > 0) {
                    bookingState.serviceId = servicesData[0].id;
                }
                selectEl.innerHTML = servicesData.map(s => 
                    `<option value="${s.id}" ${s.id === bookingState.serviceId ? 'selected' : ''}>${s.name} — ${formatCurrency(s.price)} (${s.duration})</option>`
                ).join('');
            }
        }

        function renderTeamSection() {
            const teamGrid = document.getElementById('team-grid');
            const barbers = shopConfig.barbers;

            // Temas autorais inspirados na arte de referência (Azul Mestre, Verde Esmeralda, Bordô Clássico)
            const cardThemes = [
                {
                    bgOuter: '#0F2537',
                    bgInner: '#1B3B56',
                    glow: 'rgba(212, 175, 55, 0.35)',
                    role: 'Mestre Barbeiro',
                    badgeSvg: `
                        <!-- Poste Barber Pole Dourado -->
                        <rect x="6" y="4" width="18" height="4" rx="2" fill="#E6C25A"/>
                        <rect x="8" y="8" width="14" height="36" rx="2" fill="#102536" stroke="#E6C25A" stroke-width="1.5"/>
                        <path d="M8 14 L22 10 M8 22 L22 18 M8 30 L22 26 M8 38 L22 34" stroke="#E6C25A" stroke-width="2.5"/>
                        <rect x="6" y="44" width="18" height="4" rx="2" fill="#E6C25A"/>
                    `,
                    illustrationSvg: `
                        <!-- Retrato Autoral 1: Mestre Barbeiro Clássico (Pente + Navalha) -->
                        <defs>
                            <radialGradient id="aura1" cx="50%" cy="45%" r="50%">
                                <stop offset="0%" stop-color="#E6C25A" stop-opacity="0.45"/>
                                <stop offset="65%" stop-color="#1E4463" stop-opacity="0.2"/>
                                <stop offset="100%" stop-color="#0C1D2C" stop-opacity="0"/>
                            </radialGradient>
                            <linearGradient id="skin1" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stop-color="#F6C39E"/>
                                <stop offset="100%" stop-color="#D9966C"/>
                            </linearGradient>
                            <linearGradient id="hairGrey" x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0%" stop-color="#F8FAFC"/>
                                <stop offset="50%" stop-color="#CBD5E1"/>
                                <stop offset="100%" stop-color="#64748B"/>
                            </linearGradient>
                        </defs>
                        <circle cx="170" cy="155" r="118" fill="url(#aura1)"/>
                        <circle cx="170" cy="155" r="82" stroke="#E6C25A" stroke-width="1.5" opacity="0.45"/>

                        <!-- Camisa Social Listrada + Avental Azul Marinho -->
                        <path d="M62 320 C68 238, 112 214, 170 214 C228 214, 272 238, 278 320 Z" fill="#1E3A5F" stroke="#091522" stroke-width="2.5"/>
                        <path d="M126 218 L170 256 L214 218 L228 320 L112 320 Z" fill="#172A45" stroke="#E6C25A" stroke-width="1.8"/>
                        <!-- Corrente Dourada -->
                        <path d="M142 215 Q170 242 198 215" stroke="#FBBF24" stroke-width="3.5" stroke-dasharray="3 2" fill="none"/>

                        <!-- Pescoço e Cabeça -->
                        <path d="M150 176 H190 V218 C190 228, 150 228, 150 218 Z" fill="url(#skin1)"/>
                        <rect x="128" y="84" width="84" height="104" rx="40" fill="url(#skin1)" stroke="#8C5332" stroke-width="1.8"/>
                        <!-- Orelhas -->
                        <ellipse cx="125" cy="136" rx="7" ry="13" fill="#E3A57E" stroke="#8C5332" stroke-width="1.5"/>
                        <ellipse cx="215" cy="136" rx="7" ry="13" fill="#E3A57E" stroke="#8C5332" stroke-width="1.5"/>

                        <!-- Cabelo Grisalho Penteado para Trás -->
                        <path d="M122 126 C116 74, 145 54, 182 58 C210 61, 222 82, 216 124 C210 98, 196 86, 170 86 C144 86, 130 98, 122 126 Z" fill="url(#hairGrey)" stroke="#475569" stroke-width="1.8"/>
                        <path d="M142 66 Q170 74 198 66" stroke="#94A3B8" stroke-width="2" fill="none"/>

                        <!-- Sobrancelhas, Olhos e Expressão Sorridente -->
                        <path d="M138 116 Q150 110 161 116" stroke="#CBD5E1" stroke-width="4" stroke-linecap="round" fill="none"/>
                        <path d="M179 116 Q190 110 202 116" stroke="#CBD5E1" stroke-width="4" stroke-linecap="round" fill="none"/>
                        <circle cx="150" cy="126" r="4" fill="#1E293B"/>
                        <circle cx="190" cy="126" r="4" fill="#1E293B"/>
                        <circle cx="151" cy="125" r="1.3" fill="#FFFFFF"/>
                        <circle cx="191" cy="125" r="1.3" fill="#FFFFFF"/>
                        <!-- Nariz -->
                        <path d="M170 124 L165 144 Q170 148 175 144" stroke="#9A5B36" stroke-width="2" fill="none" stroke-linecap="round"/>

                        <!-- Barba Cheia e Bigode Imponente -->
                        <path d="M126 142 C126 188, 146 206, 170 206 C194 206, 214 188, 214 142 C206 154, 192 158, 170 158 C148 158, 134 154, 126 142 Z" fill="url(#hairGrey)" stroke="#475569" stroke-width="1.8"/>
                        <!-- Sorriso -->
                        <path d="M153 163 Q170 176 187 163 Z" fill="#FFFFFF" stroke="#64748B" stroke-width="1.2"/>
                        <!-- Bigode Curvado -->
                        <path d="M136 162 C146 148, 165 150, 170 157 C175 150, 194 148, 204 162 C192 164, 178 162, 170 159 C162 162, 148 164, 136 162 Z" fill="#F8FAFC" stroke="#64748B" stroke-width="1.5"/>

                        <!-- Mãos Cruzadas Segurando Pente Âmbar e Navalha -->
                        <!-- Pente na Mão Esquerda -->
                        <g transform="translate(105, 212) rotate(-28)">
                            <rect x="0" y="0" width="22" height="72" rx="4" fill="#B45309" stroke="#FDE68A" stroke-width="1.2"/>
                            <path d="M12 6 H22 M12 12 H22 M12 18 H22 M12 24 H22 M12 30 H22 M12 36 H22 M12 42 H22 M12 48 H22 M12 54 H22 M12 60 H22 M12 66 H22" stroke="#451A03" stroke-width="2"/>
                        </g>
                        <!-- Navalha na Mão Direita -->
                        <g transform="translate(182, 202) rotate(32)">
                            <path d="M8 0 L22 0 L19 66 L10 66 Z" fill="#E2E8F0" stroke="#475569" stroke-width="1.5"/>
                            <rect x="6" y="62" width="16" height="44" rx="5" fill="#1E293B" stroke="#E6C25A" stroke-width="1.5"/>
                        </g>
                        <!-- Antebraços e Mãos -->
                        <path d="M108 258 Q170 236 226 264 L214 294 Q170 274 118 288 Z" fill="url(#skin1)" stroke="#8C5332" stroke-width="1.8"/>
                        <!-- Relógio Dourado no Pulso -->
                        <rect x="192" y="268" width="14" height="22" rx="4" fill="#FBBF24" stroke="#78350F" stroke-width="1.5"/>
                    `
                },
                {
                    bgOuter: '#122B22',
                    bgInner: '#1E4637',
                    glow: 'rgba(212, 175, 55, 0.35)',
                    role: 'Barbeiro Especialista',
                    badgeSvg: `
                        <!-- Tesoura Dourada Vertical -->
                        <path d="M9 8 L21 34 M21 8 L9 34" stroke="#E6C25A" stroke-width="2.2" stroke-linecap="round"/>
                        <circle cx="8" cy="39" r="4.5" stroke="#E6C25A" stroke-width="2" fill="none"/>
                        <circle cx="22" cy="39" r="4.5" stroke="#E6C25A" stroke-width="2" fill="none"/>
                    `,
                    illustrationSvg: `
                        <!-- Retrato Autoral 2: Barbeiro Moderno Fade (Máquinas de Corte) -->
                        <defs>
                            <radialGradient id="aura2" cx="50%" cy="45%" r="50%">
                                <stop offset="0%" stop-color="#E6C25A" stop-opacity="0.45"/>
                                <stop offset="65%" stop-color="#1E4637" stop-opacity="0.25"/>
                                <stop offset="100%" stop-color="#0D2019" stop-opacity="0"/>
                            </radialGradient>
                            <linearGradient id="skin2" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stop-color="#F2B88E"/>
                                <stop offset="100%" stop-color="#C98258"/>
                            </linearGradient>
                            <linearGradient id="beardBrown" x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0%" stop-color="#4A2C18"/>
                                <stop offset="100%" stop-color="#231208"/>
                            </linearGradient>
                        </defs>
                        <circle cx="170" cy="155" r="118" fill="url(#aura2)"/>
                        <circle cx="170" cy="155" r="82" stroke="#E6C25A" stroke-width="1.5" opacity="0.45"/>

                        <!-- Camisa Verde Esmeralda + Avental de Couro Escuro -->
                        <path d="M64 320 C70 236, 114 214, 170 214 C226 214, 270 236, 276 320 Z" fill="#1B4332" stroke="#081C15" stroke-width="2.5"/>
                        <path d="M124 218 L170 250 L216 218 L232 320 L108 320 Z" fill="#1C1917" stroke="#E6C25A" stroke-width="1.8"/>
                        <!-- Alças e Fivelas Douradas do Avental -->
                        <rect x="122" y="216" width="12" height="38" rx="3" fill="#78350F" stroke="#FBBF24" stroke-width="1.5"/>
                        <rect x="206" y="216" width="12" height="38" rx="3" fill="#78350F" stroke="#FBBF24" stroke-width="1.5"/>

                        <!-- Pescoço e Cabeça -->
                        <path d="M150 176 H190 V218 C190 228, 150 228, 150 218 Z" fill="url(#skin2)"/>
                        <rect x="129" y="84" width="82" height="104" rx="38" fill="url(#skin2)" stroke="#7C4324" stroke-width="1.8"/>
                        <ellipse cx="126" cy="136" rx="6.5" ry="12" fill="#DC9B70"/>
                        <ellipse cx="214" cy="136" rx="6.5" ry="12" fill="#DC9B70"/>

                        <!-- Cabelo Pompadour / Fade Moderno -->
                        <path d="M126 116 C122 68, 145 48, 184 52 C214 55, 222 76, 212 96 C202 86, 184 82, 162 84 C144 86, 134 98, 126 116 Z" fill="url(#beardBrown)" stroke="#1C0E06" stroke-width="1.8"/>
                        <path d="M142 64 Q174 58 202 70" stroke="#78472A" stroke-width="2.5" fill="none" stroke-linecap="round"/>

                        <!-- Olhos e Sobrancelhas Marcantes -->
                        <path d="M139 115 L161 118" stroke="#231208" stroke-width="4" stroke-linecap="round"/>
                        <path d="M179 118 L201 115" stroke="#231208" stroke-width="4" stroke-linecap="round"/>
                        <circle cx="150" cy="126" r="4" fill="#0F172A"/>
                        <circle cx="190" cy="126" r="4" fill="#0F172A"/>
                        <circle cx="151" cy="125" r="1.3" fill="#FFFFFF"/>
                        <circle cx="191" cy="125" r="1.3" fill="#FFFFFF"/>
                        <path d="M170 124 L166 144 Q170 147 174 144" stroke="#8C4A27" stroke-width="2" fill="none" stroke-linecap="round"/>

                        <!-- Barba Cheia Estilizada + Bigode -->
                        <path d="M128 142 C128 188, 148 206, 170 206 C192 206, 212 188, 212 142 C204 154, 190 158, 170 158 C150 158, 136 154, 128 142 Z" fill="url(#beardBrown)" stroke="#1C0E06" stroke-width="1.8"/>
                        <path d="M142 162 C152 150, 166 152, 170 158 C174 152, 188 150, 198 162 C188 164, 176 162, 170 160 C164 162, 152 164, 142 162 Z" fill="#3B2110"/>
                        <path d="M160 167 H180" stroke="#E3A57E" stroke-width="3" stroke-linecap="round"/>

                        <!-- Duas Máquinas de Corte (Clipper & Trimmer) -->
                        <g transform="translate(88, 208) rotate(-24)">
                            <rect x="4" y="14" width="32" height="72" rx="10" fill="#1E293B" stroke="#E6C25A" stroke-width="2"/>
                            <rect x="2" y="4" width="36" height="12" rx="3" fill="#CBD5E1"/>
                            <circle cx="20" cy="44" r="5" fill="#E6C25A"/>
                        </g>
                        <g transform="translate(178, 224) rotate(22)">
                            <rect x="4" y="12" width="26" height="62" rx="8" fill="#0F172A" stroke="#E6C25A" stroke-width="2"/>
                            <rect x="0" y="2" width="34" height="10" rx="2" fill="#FBBF24"/>
                        </g>
                        <!-- Braços e Relógio -->
                        <path d="M98 256 L142 268 L136 296 L88 286 Z" fill="url(#skin2)" stroke="#7C4324" stroke-width="1.6"/>
                        <path d="M236 258 L192 270 L198 296 L246 286 Z" fill="url(#skin2)" stroke="#7C4324" stroke-width="1.6"/>
                        <rect x="206" y="268" width="14" height="20" rx="4" fill="#334155" stroke="#E6C25A" stroke-width="1.5"/>
                    `
                },
                {
                    bgOuter: '#38130E',
                    bgInner: '#5C2118',
                    glow: 'rgba(212, 175, 55, 0.35)',
                    role: 'Estilista & Visagista',
                    badgeSvg: `
                        <!-- Navalha Aberta Dourada -->
                        <path d="M8 26 L24 8 L27 11 L12 29 Z" fill="#E6C25A"/>
                        <path d="M7 27 L24 35 C26 36, 25 39, 22 38 L6 31 Z" fill="#E6C25A"/>
                    `,
                    illustrationSvg: `
                        <!-- Retrato Autoral 3: Barbeiro Artístico (Tesouras Duplas + Tatuagens) -->
                        <defs>
                            <radialGradient id="aura3" cx="50%" cy="45%" r="50%">
                                <stop offset="0%" stop-color="#E6C25A" stop-opacity="0.45"/>
                                <stop offset="65%" stop-color="#5C2118" stop-opacity="0.25"/>
                                <stop offset="100%" stop-color="#290D09" stop-opacity="0"/>
                            </radialGradient>
                            <linearGradient id="skin3" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stop-color="#F5BE96"/>
                                <stop offset="100%" stop-color="#CE885E"/>
                            </linearGradient>
                            <linearGradient id="hairDark" x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0%" stop-color="#3B2314"/>
                                <stop offset="100%" stop-color="#1A0F08"/>
                            </linearGradient>
                        </defs>
                        <circle cx="170" cy="155" r="118" fill="url(#aura3)"/>
                        <circle cx="170" cy="155" r="82" stroke="#E6C25A" stroke-width="1.5" opacity="0.45"/>

                        <!-- Camisa Cinza Chumbo + Avental Marrom Couro -->
                        <path d="M62 320 C68 236, 114 214, 170 214 C226 214, 272 236, 278 320 Z" fill="#4B5563" stroke="#1F2937" stroke-width="2.5"/>
                        <path d="M126 218 L170 252 L214 218 L228 320 L112 320 Z" fill="#6B341E" stroke="#E6C25A" stroke-width="1.8"/>

                        <!-- Pescoço (com detalhe de tattoo) e Cabeça -->
                        <path d="M150 176 H190 V218 C190 228, 150 228, 150 218 Z" fill="url(#skin3)"/>
                        <path d="M152 192 Q160 202 154 210 M188 192 Q180 202 186 210" stroke="#1E293B" stroke-width="2" fill="none" opacity="0.6"/>
                        <rect x="129" y="84" width="82" height="104" rx="38" fill="url(#skin3)" stroke="#7C4324" stroke-width="1.8"/>

                        <!-- Cabelo Topete Texturizado -->
                        <path d="M124 116 C120 66, 148 44, 186 50 C216 54, 224 78, 212 100 C200 88, 182 84, 160 86 C142 88, 132 100, 124 116 Z" fill="url(#hairDark)" stroke="#120A05" stroke-width="1.8"/>
                        <path d="M144 62 Q176 54 204 68" stroke="#6E4429" stroke-width="2.5" fill="none" stroke-linecap="round"/>

                        <!-- Sobrancelhas, Olhos e Sorriso Aberto -->
                        <path d="M139 114 Q150 109 161 115" stroke="#1A0F08" stroke-width="4" stroke-linecap="round" fill="none"/>
                        <path d="M179 115 Q190 109 201 114" stroke="#1A0F08" stroke-width="4" stroke-linecap="round" fill="none"/>
                        <circle cx="150" cy="125" r="4" fill="#0F172A"/>
                        <circle cx="190" cy="125" r="4" fill="#0F172A"/>
                        <circle cx="151" cy="124" r="1.3" fill="#FFFFFF"/>
                        <circle cx="191" cy="124" r="1.3" fill="#FFFFFF"/>
                        <path d="M170 124 L166 143 Q170 146 174 143" stroke="#8C4A27" stroke-width="2" fill="none" stroke-linecap="round"/>

                        <!-- Barba Cheia e Bigode -->
                        <path d="M128 142 C128 188, 148 206, 170 206 C192 206, 212 188, 212 142 C204 154, 190 158, 170 158 C150 158, 136 154, 128 142 Z" fill="url(#hairDark)" stroke="#120A05" stroke-width="1.8"/>
                        <path d="M154 162 Q170 174 186 162 Z" fill="#FFFFFF"/>
                        <path d="M142 161 C152 149, 166 151, 170 157 C174 151, 188 149, 198 161 C188 163, 176 161, 170 159 C164 161, 152 163, 142 161 Z" fill="#29170C"/>

                        <!-- Braços Cruzados Tatuados + Duas Tesouras Profissionais -->
                        <path d="M96 264 Q170 242 244 264 L236 296 Q170 276 104 296 Z" fill="url(#skin3)" stroke="#7C4324" stroke-width="1.8"/>
                        <!-- Arte de Tatuagem nos Antebraços -->
                        <g opacity="0.55" stroke="#1E293B" stroke-width="1.8" fill="none">
                            <circle cx="122" cy="276" r="8"/>
                            <path d="M114 276 L130 276 M122 268 L122 284 M136 270 Q146 278 136 286"/>
                            <circle cx="218" cy="276" r="8"/>
                            <path d="M210 276 L226 276 M218 268 L218 284 M204 270 Q194 278 204 286"/>
                        </g>
                        <!-- Tesoura Esquerda -->
                        <g transform="translate(105, 206) rotate(-25)">
                            <path d="M10 0 L24 44 M24 0 L10 44" stroke="#E2E8F0" stroke-width="3.5" stroke-linecap="round"/>
                            <circle cx="8" cy="50" r="7" stroke="#CBD5E1" stroke-width="3" fill="none"/>
                            <circle cx="26" cy="50" r="7" stroke="#CBD5E1" stroke-width="3" fill="none"/>
                        </g>
                        <!-- Tesoura Direita -->
                        <g transform="translate(202, 200) rotate(25)">
                            <path d="M10 0 L24 44 M24 0 L10 44" stroke="#E2E8F0" stroke-width="3.5" stroke-linecap="round"/>
                            <circle cx="8" cy="50" r="7" stroke="#CBD5E1" stroke-width="3" fill="none"/>
                            <circle cx="26" cy="50" r="7" stroke="#CBD5E1" stroke-width="3" fill="none"/>
                        </g>
                    `
                }
            ];

            teamGrid.className = barbers.length === 1 
                ? 'grid grid-cols-1 max-w-md mx-auto gap-8' 
                : barbers.length === 2 
                ? 'grid grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto gap-8' 
                : 'grid grid-cols-1 md:grid-cols-3 gap-8';

            teamGrid.innerHTML = barbers.map((barberName, idx) => {
                const theme = cardThemes[idx % cardThemes.length];
                const firstName = barberName.split(' ')[0];
                const roleLabel = idx === 0 && barbers.length > 1 ? 'Mestre' : 'Barbeiro';

                return `
                    <div class="group rounded-[26px] p-[3px] bg-gradient-to-b from-[#F3D27A] via-[#C59B27] to-[#8C6A14] shadow-[0_0_30px_rgba(197,155,39,0.22)] hover:shadow-[0_0_42px_rgba(197,155,39,0.45)] transition-all duration-300">
                        <div class="rounded-[23px] overflow-hidden flex flex-col justify-between h-full border-2 border-[#0B0B0D]" style="background: radial-gradient(circle at 50% 35%, ${theme.bgInner}, ${theme.bgOuter});">
                            
                            <!-- Moldura Ilustrada Autoral (Baseada na Arte de Referência) -->
                            <div class="relative h-80 sm:h-84 w-full overflow-hidden pt-3 px-4">
                                <!-- Borda Interna Dourada Fina -->
                                <div class="absolute inset-3 rounded-2xl border border-[#E6C25A]/55 pointer-events-none z-10"></div>

                                <!-- Nome & Cargo Estilizados no Canto Esquerdo (Igual à Arte) -->
                                <div class="absolute top-7 left-7 z-20 pointer-events-none">
                                    <h3 class="font-serif text-2xl sm:text-[26px] font-bold text-[#F7E3A1] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] leading-none">
                                        ${firstName}
                                    </h3>
                                    <p class="text-xs sm:text-sm font-medium text-[#E6C25A] mt-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                                        - ${roleLabel}
                                    </p>
                                </div>

                                <!-- Ícone Dourado Flutuante no Canto Direito (Barber Pole / Tesoura / Navalha) -->
                                <div class="absolute top-7 right-7 z-20 pointer-events-none opacity-95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
                                    <svg viewBox="0 0 32 52" class="w-7 h-11" xmlns="http://www.w3.org/2000/svg">
                                        ${theme.badgeSvg}
                                    </svg>
                                </div>

                                <!-- Personagem Ilustrado Central -->
                                <svg viewBox="0 0 340 315" class="w-full h-full object-contain group-hover:scale-105 transition-transform duration-500" xmlns="http://www.w3.org/2000/svg">
                                    ${theme.illustrationSvg}
                                </svg>

                                <div class="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0B0B0D] via-[#0B0B0D]/70 to-transparent z-10"></div>
                            </div>

                            <!-- Rodapé do Card com Nome Completo e Botão de Agendamento -->
                            <div class="bg-[#0B0B0D]/95 px-6 pb-6 pt-3 text-center relative z-20">
                                <p class="font-serif text-lg font-bold text-imperial-offwhite">${barberName}</p>
                                <p class="text-imperial-gold text-xs font-medium tracking-wider uppercase mt-0.5">${theme.role}</p>

                                <button onclick="selectBarberAndScroll('${barberName.replace(/'/g, "\\'")}')" class="mt-4 w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#C59B27] to-[#DFB94C] hover:from-[#DFB94C] hover:to-[#F3D27A] text-imperial-black font-bold text-xs sm:text-sm transition-all shadow-lg shadow-imperial-gold/20 flex items-center justify-center gap-2">
                                    <span>Agendar com ${firstName}</span>
                                    <i class="fa-solid fa-arrow-right text-xs"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        function renderBookingBarberSelector() {
            const container = document.getElementById('barber-selector');
            const options = ['Sem Preferência', ...shopConfig.barbers];

            // Se o barbeiro selecionado anteriormente foi removido pelo dono, volta para "Sem Preferência"
            if (!options.includes(bookingState.barber)) {
                bookingState.barber = 'Sem Preferência';
            }

            container.innerHTML = options.map(name => {
                const isSelected = bookingState.barber === name;
                const displayName = name === 'Sem Preferência' ? 'Qualquer Um' : name;
                return `
                    <button type="button" onclick="selectBarberOption('${name.replace(/'/g, "\\'")}')" class="barber-btn py-3 px-3 rounded-xl text-xs font-semibold border transition-all text-center truncate ${
                        isSelected 
                        ? 'border-imperial-gold bg-imperial-gold/15 text-imperial-gold' 
                        : 'border-imperial-gold/20 bg-imperial-slate text-imperial-offwhite hover:border-imperial-gold/60'
                    }">
                        ${displayName}
                    </button>
                `;
            }).join('');
        }

        // ==========================================
        // AGENDAMENTO E BLOQUEIO EM TEMPO REAL
        // ==========================================
        function isTimePastToday(date, time) {
            if (!date || date !== getTodayISO()) return false;
            const [hh, mm] = time.split(':').map(Number);
            const now = new Date();
            const slotDate = new Date();
            slotDate.setHours(hh, mm, 0, 0);
            return slotDate.getTime() <= now.getTime();
        }

        function isSlotOccupied(date, barber, time) {
            if (!date) return false;
            if (isTimePastToday(date, time)) return true;

            const activeBookingsOnSlot = allBookings.filter(b => b.date === date && b.time === time && b.status === 'agendado');
            if (activeBookingsOnSlot.length === 0) return false;

            if (barber !== 'Sem Preferência') {
                return activeBookingsOnSlot.some(b => b.barber === barber);
            }

            const totalBarbers = Math.max(shopConfig.barbers.length, 1);
            return activeBookingsOnSlot.length >= totalBarbers;
        }

        window.filterServices = function(category) {
            activeServiceCategory = category;
            document.querySelectorAll('.service-tab').forEach(btn => {
                btn.classList.remove('bg-imperial-gold', 'text-imperial-black', 'shadow-md');
                btn.classList.add('bg-imperial-slate', 'text-imperial-offwhite', 'border', 'border-imperial-gold/15');
            });

            const activeBtn = document.getElementById(`tab-${category}`);
            if (activeBtn) {
                activeBtn.classList.remove('bg-imperial-slate', 'text-imperial-offwhite', 'border', 'border-imperial-gold/15');
                activeBtn.classList.add('bg-imperial-gold', 'text-imperial-black', 'shadow-md');
            }

            const categoryBadges = {
                cabelo: `<svg viewBox="0 0 48 48" class="w-11 h-11 shrink-0" xmlns="http://www.w3.org/2000/svg"><rect width="48" height="48" rx="12" fill="#2A2212"/><path d="M15 14 L33 32 M33 14 L15 32" stroke="#FBBF24" stroke-width="3.5" stroke-linecap="round"/><circle cx="14" cy="34" r="5" stroke="#F59E0B" stroke-width="2.5" fill="none"/><circle cx="34" cy="34" r="5" stroke="#F59E0B" stroke-width="2.5" fill="none"/></svg>`,
                barba: `<svg viewBox="0 0 48 48" class="w-11 h-11 shrink-0" xmlns="http://www.w3.org/2000/svg"><rect width="48" height="48" rx="12" fill="#2B161A"/><path d="M12 31 L33 13 C36 10, 40 14, 37 18 L18 35 Z" fill="#E2E8F0"/><path d="M11 32 L34 38 C37 39, 38 35, 35 33 L14 29 Z" fill="#F43F5E"/></svg>`,
                combos: `<svg viewBox="0 0 48 48" class="w-11 h-11 shrink-0" xmlns="http://www.w3.org/2000/svg"><rect width="48" height="48" rx="12" fill="#162724"/><path d="M11 31 L9 17 L18 23 L24 13 L30 23 L39 17 L37 31 Z" fill="#FBBF24"/><rect x="11" y="33" width="26" height="4" rx="2" fill="#10B981"/></svg>`
            };

            const filtered = servicesData.filter(s => s.category === category);
            const grid = document.getElementById('services-grid');
            
            grid.innerHTML = filtered.map(service => `
                <div class="bg-imperial-black/80 p-6 rounded-2xl border border-imperial-gold/15 hover:border-imperial-gold/50 transition-all flex flex-col justify-between gap-4 group">
                    <div>
                        <div class="flex items-start justify-between gap-3">
                            <div class="flex items-start gap-3.5">
                                ${categoryBadges[service.category] || categoryBadges.cabelo}
                                <div>
                                    <h3 class="font-serif text-xl font-bold text-imperial-offwhite group-hover:text-imperial-gold transition-colors">${service.name}</h3>
                                    <div class="flex items-center gap-2 text-xs text-imperial-muted mt-1">
                                        <span><i class="fa-regular fa-clock text-imperial-gold mr-1"></i>${service.duration}</span>
                                        <span>•</span>
                                        <span>Hora marcada</span>
                                    </div>
                                </div>
                            </div>
                            <span class="font-display text-lg font-bold text-imperial-gold shrink-0">${formatCurrency(service.price)}</span>
                        </div>
                        <p class="text-imperial-muted text-sm mt-3 leading-relaxed">${service.description}</p>
                    </div>
                    <div class="pt-3 border-t border-imperial-offwhite/5 flex justify-end">
                        <button onclick="selectServiceAndScroll('${service.id}')" class="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-imperial-gold hover:text-imperial-goldLight py-2.5 px-4 rounded-xl bg-imperial-slate/70 hover:bg-imperial-slate transition-all">
                            <span>Agendar Este Serviço</span>
                            <i class="fa-solid fa-arrow-right"></i>
                        </button>
                    </div>
                </div>
            `).join('');
        };

        window.selectServiceAndScroll = function(serviceId) {
            bookingState.serviceId = serviceId;
            const selectEl = document.getElementById('booking-service');
            if (selectEl) selectEl.value = serviceId;
            updateBookingSummary();
            document.getElementById('agendamento').scrollIntoView({ behavior: 'smooth' });
        };

        window.selectBarberAndScroll = function(barberName) {
            selectBarberOption(barberName);
            document.getElementById('agendamento').scrollIntoView({ behavior: 'smooth' });
        };

        window.filterGallery = function(category, btnEl) {
            document.querySelectorAll('.gallery-filter').forEach(btn => {
                btn.classList.remove('bg-imperial-gold', 'text-imperial-black');
                btn.classList.add('bg-imperial-slate', 'text-imperial-offwhite');
            });
            if (btnEl) {
                btnEl.classList.remove('bg-imperial-slate', 'text-imperial-offwhite');
                btnEl.classList.add('bg-imperial-gold', 'text-imperial-black');
            }

            document.querySelectorAll('.gallery-item').forEach(item => {
                if (category === 'todos' || item.dataset.category === category) {
                    item.classList.remove('hidden');
                } else {
                    item.classList.add('hidden');
                }
            });
        };

        function initBookingForm() {
            const selectEl = document.getElementById('booking-service');
            selectEl.innerHTML = servicesData.map(s => 
                `<option value="${s.id}" ${s.id === bookingState.serviceId ? 'selected' : ''}>${s.name} — ${formatCurrency(s.price)} (${s.duration})</option>`
            ).join('');

            const dateInput = document.getElementById('booking-date');
            const todayStr = getTodayISO();
            dateInput.min = todayStr;
            dateInput.value = todayStr;
            bookingState.date = todayStr;

            renderTimeSlots();
            updateBookingSummary();
        }

        window.onDateOrBarberChange = function() {
            bookingState.date = document.getElementById('booking-date').value;
            renderTimeSlots();
            updateBookingSummary();
        };

        function renderTimeSlots() {
            const container = document.getElementById('time-slots');
            
            if (bookingState.time && isSlotOccupied(bookingState.date, bookingState.barber, bookingState.time)) {
                bookingState.time = '';
            }

            if (!bookingState.time) {
                const firstFree = availableTimes.find(t => !isSlotOccupied(bookingState.date, bookingState.barber, t));
                if (firstFree) bookingState.time = firstFree;
            }

            container.innerHTML = availableTimes.map(time => {
                const isPast = isTimePastToday(bookingState.date, time);
                const occupied = isSlotOccupied(bookingState.date, bookingState.barber, time);
                const isSelected = bookingState.time === time && !occupied;

                if (occupied) {
                    const label = isPast ? 'Encerrado' : 'Ocupado';
                    return `
                        <button type="button" disabled title="${isPast ? 'Horário já passou' : 'Horário já reservado'}" class="py-2 px-2 rounded-lg text-[11px] font-semibold border border-red-500/20 bg-red-950/30 text-red-400/70 cursor-not-allowed flex flex-col items-center justify-center leading-tight">
                            <span class="line-through">${time}</span>
                            <span class="text-[9px] uppercase tracking-wider font-bold text-red-400">${label}</span>
                        </button>
                    `;
                }

                return `
                    <button type="button" onclick="selectTimeSlot('${time}')" class="py-2.5 px-2 rounded-lg text-xs font-semibold border transition-all ${
                        isSelected 
                        ? 'bg-imperial-gold text-imperial-black border-imperial-gold shadow-sm' 
                        : 'bg-imperial-slate text-imperial-offwhite border-imperial-gold/20 hover:border-imperial-gold/60'
                    }">
                        ${time}
                    </button>
                `;
            }).join('');
        }

        window.selectTimeSlot = function(time) {
            if (isSlotOccupied(bookingState.date, bookingState.barber, time)) {
                showToast('Este horário acabou de ser ocupado. Escolha outro.', 'error');
                renderTimeSlots();
                return;
            }
            bookingState.time = time;
            renderTimeSlots();
            updateBookingSummary();
        };

        window.selectBarberOption = function(barberName) {
            bookingState.barber = barberName;
            renderBookingBarberSelector();
            renderTimeSlots();
            updateBookingSummary();
        };

        window.maskPhone = function(input) {
            let v = input.value.replace(/\D/g, '');
            v = v.replace(/^(\d{2})(\d)/g, '($1) $2');
            v = v.replace(/(\d)(\d{4})$/, '$1-$2');
            input.value = v;
        };

        window.updateBookingSummary = function() {
            const selectEl = document.getElementById('booking-service');
            bookingState.serviceId = selectEl.value;
            bookingState.date = document.getElementById('booking-date').value;
            bookingState.clientName = document.getElementById('client-name').value.trim();
            bookingState.clientPhone = document.getElementById('client-phone').value.trim();

            const selectedService = servicesData.find(s => s.id === bookingState.serviceId) || servicesData[0];

            let dateFormatted = 'Selecione data e hora';
            if (bookingState.date && bookingState.time) {
                dateFormatted = `${formatDateBR(bookingState.date)} às ${bookingState.time}`;
            } else if (bookingState.date) {
                dateFormatted = `${formatDateBR(bookingState.date)} (Agenda cheia)`;
            }

            document.getElementById('summary-service').textContent = selectedService.name;
            document.getElementById('summary-duration').textContent = selectedService.duration;
            document.getElementById('summary-barber').textContent = bookingState.barber;
            document.getElementById('summary-datetime').textContent = dateFormatted;
            document.getElementById('summary-client').textContent = bookingState.clientName || '—';
            document.getElementById('summary-price').textContent = formatCurrency(selectedService.price);

            document.getElementById('booking-error').classList.add('hidden');
        };

        function validateBooking() {
            const errorBox = document.getElementById('booking-error');
            const errorText = document.getElementById('booking-error-text');

            if (!bookingState.date) {
                errorText.textContent = 'Selecione uma data para o atendimento.';
                errorBox.classList.remove('hidden');
                return false;
            }
            if (!bookingState.time || isSlotOccupied(bookingState.date, bookingState.barber, bookingState.time)) {
                errorText.textContent = 'Selecione um horário disponível.';
                errorBox.classList.remove('hidden');
                return false;
            }
            if (bookingState.clientName.length < 3) {
                errorText.textContent = 'Informe seu nome completo para identificarmos sua reserva.';
                errorBox.classList.remove('hidden');
                document.getElementById('client-name').focus();
                return false;
            }
            if (normalizePhone(bookingState.clientPhone).length < 10) {
                errorText.textContent = 'Informe seu número de WhatsApp com DDD.';
                errorBox.classList.remove('hidden');
                document.getElementById('client-phone').focus();
                return false;
            }

            errorBox.classList.add('hidden');
            return true;
        }

        window.confirmBooking = async function() {
            if (!validateBooking()) return;

            const btn = document.getElementById('confirm-booking-btn');
            const btnIcon = document.getElementById('confirm-btn-icon');
            const btnText = document.getElementById('confirm-btn-text');

            btn.disabled = true;
            btnIcon.className = 'fa-solid fa-spinner fa-spin';
            btnText.textContent = 'Salvando Horário...';

            try {
                if (isSlotOccupied(bookingState.date, bookingState.barber, bookingState.time)) {
                    showToast('Ops! Este horário acabou de ser reservado.', 'error');
                    renderTimeSlots();
                    return;
                }

                const selectedService = servicesData.find(s => s.id === bookingState.serviceId);
                const newBookingPayload = {
                    serviceId: selectedService.id,
                    serviceName: selectedService.name,
                    price: selectedService.price,
                    duration: selectedService.duration,
                    barber: bookingState.barber,
                    date: bookingState.date,
                    time: bookingState.time,
                    clientName: bookingState.clientName,
                    clientPhone: bookingState.clientPhone,
                    clientPhoneNormalized: normalizePhone(bookingState.clientPhone),
                    status: 'agendado'
                };

                if (!useLocalFallback && currentUser && db) {
                    const bookingsRef = collection(db, 'artifacts', appId, 'public', 'data', 'agendamentos');
                    await addDoc(bookingsRef, {
                        ...newBookingPayload,
                        createdAt: serverTimestamp(),
                        createdBy: currentUser.uid
                    });
                } else {
                    allBookings.push({ id: `local_${Date.now()}`, ...newBookingPayload });
                    saveLocalFallbackData();
                    renderTimeSlots();
                }

                const dateBR = formatDateBR(bookingState.date);
                document.getElementById('modal-client-name').textContent = bookingState.clientName;
                document.getElementById('modal-details').innerHTML = `
                    <div class="flex justify-between"><span class="text-imperial-muted">Barbearia:</span><span class="font-semibold text-imperial-offwhite">${shopConfig.name}</span></div>
                    <div class="flex justify-between"><span class="text-imperial-muted">Serviço:</span><span class="font-semibold text-imperial-offwhite">${selectedService.name}</span></div>
                    <div class="flex justify-between"><span class="text-imperial-muted">Profissional:</span><span class="font-semibold text-imperial-offwhite">${bookingState.barber}</span></div>
                    <div class="flex justify-between"><span class="text-imperial-muted">Data e Hora:</span><span class="font-semibold text-imperial-gold">${dateBR} às ${bookingState.time}</span></div>
                    <div class="flex justify-between"><span class="text-imperial-muted">Valor:</span><span class="font-bold text-imperial-offwhite">${formatCurrency(selectedService.price)}</span></div>
                `;

                const modal = document.getElementById('confirmation-modal');
                modal.classList.remove('hidden');
                modal.classList.add('flex');

                showToast('Agendamento salvo com sucesso!', 'success');
            } catch (error) {
                console.error('Erro ao salvar agendamento:', error);
                showToast('Erro ao registrar agendamento. Tente novamente.', 'error');
            } finally {
                btn.disabled = false;
                btnIcon.className = 'fa-solid fa-check-circle';
                btnText.textContent = 'Confirmar Agendamento';
            }
        };

        window.closeConfirmationModal = function() {
            const modal = document.getElementById('confirmation-modal');
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        };

        window.sendWhatsAppBooking = function() {
            if (!validateBooking()) return;

            const selectedService = servicesData.find(s => s.id === bookingState.serviceId);
            const dateBR = formatDateBR(bookingState.date);

            const message = `Olá, *${shopConfig.name}*! Acabei de agendar meu horário pelo site:\n\n` +
                `👤 *Cliente:* ${bookingState.clientName}\n` +
                `📱 *Meu WhatsApp:* ${bookingState.clientPhone}\n` +
                `✂️ *Serviço:* ${selectedService.name} (${formatCurrency(selectedService.price)})\n` +
                `💈 *Profissional:* ${bookingState.barber}\n` +
                `📅 *Data:* ${dateBR}\n` +
                `⏰ *Horário:* ${bookingState.time}\n\n` +
                `Até já!`;

            const whatsappNumber = formatWhatsAppLinkNumber(shopConfig.whatsapp);
            const url = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
            window.open(url, '_blank', 'noopener,noreferrer');
        };

        // ==========================================
        // MEUS AGENDAMENTOS (CLIENTE)
        // ==========================================
        window.openMyBookingsModal = function() {
            const modal = document.getElementById('my-bookings-modal');
            modal.classList.remove('hidden');
            modal.classList.add('flex');

            const formPhone = document.getElementById('client-phone').value;
            const searchInput = document.getElementById('search-client-phone');
            if (formPhone && !searchInput.value) {
                searchInput.value = formPhone;
                searchClientBookings(true);
            }
        };

        window.closeMyBookingsModal = function() {
            const modal = document.getElementById('my-bookings-modal');
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        };

        window.searchClientBookings = function(silent = false) {
            const rawPhone = document.getElementById('search-client-phone').value;
            const cleanPhone = normalizePhone(rawPhone);
            const listContainer = document.getElementById('my-bookings-list');

            if (cleanPhone.length < 8) {
                if (!silent) showToast('Digite um número de telefone válido com DDD.', 'error');
                return;
            }

            const matches = allBookings.filter(b => {
                const storedPhone = b.clientPhoneNormalized || normalizePhone(b.clientPhone);
                return storedPhone.endsWith(cleanPhone) || cleanPhone.endsWith(storedPhone);
            });

            if (matches.length === 0) {
                listContainer.innerHTML = `
                    <div class="text-center py-8 px-4 rounded-xl bg-imperial-black/50 border border-imperial-gold/15 text-imperial-muted text-sm">
                        <i class="fa-regular fa-calendar-xmark text-2xl text-imperial-gold/60 mb-2 block"></i>
                        Nenhum agendamento encontrado para <strong class="text-imperial-offwhite">${rawPhone}</strong>.
                    </div>
                `;
                return;
            }

            listContainer.innerHTML = matches.map(item => {
                const isCancelled = item.status === 'cancelado';
                const isCompleted = item.status === 'concluido';

                let statusBadge = `<span class="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">Confirmado</span>`;
                if (isCancelled) {
                    statusBadge = `<span class="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-red-500/15 text-red-400 border border-red-500/30">Cancelado</span>`;
                } else if (isCompleted) {
                    statusBadge = `<span class="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-sky-500/15 text-sky-400 border border-sky-500/30">Concluído</span>`;
                }

                return `
                    <div class="p-4 rounded-xl bg-imperial-black/80 border ${isCancelled ? 'border-red-500/20 opacity-75' : 'border-imperial-gold/25'} flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div class="space-y-1">
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="font-serif font-bold text-imperial-offwhite">${item.serviceName}</span>
                                ${statusBadge}
                            </div>
                            <p class="text-xs text-imperial-gold font-semibold">
                                <i class="fa-regular fa-calendar mr-1"></i> ${formatDateBR(item.date)} às ${item.time}
                                <span class="text-imperial-muted font-normal ml-2">• ${item.barber}</span>
                            </p>
                            <p class="text-xs text-imperial-muted">Valor: <strong class="text-imperial-offwhite">${formatCurrency(item.price)}</strong></p>
                        </div>

                        ${(!isCancelled && !isCompleted) ? `
                            <button onclick="updateBookingStatus('${item.id}', 'cancelado', this)" class="px-4 py-2.5 rounded-xl bg-red-950/60 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/30 text-xs font-semibold transition-all shrink-0 flex items-center justify-center gap-1.5">
                                <i class="fa-solid fa-ban"></i>
                                <span>Cancelar Horário</span>
                            </button>
                        ` : ''}
                    </div>
                `;
            }).join('');
        };

        // ==========================================
        // FLUXO DE SEGURANÇA POR PIN (PRIMEIRO ACESSO / LOGIN)
        // ==========================================
        let isOwnerAuthenticated = false;

        window.openOwnerPanel = function() {
            if (isOwnerAuthenticated) {
                showOwnerDashboard();
                return;
            }

            const pinModal = document.getElementById('pin-modal');
            pinModal.classList.remove('hidden');
            pinModal.classList.add('flex');

            document.getElementById('pin-setup-view').classList.add('hidden');
            document.getElementById('pin-login-view').classList.remove('hidden');
            document.getElementById('pin-forgot-view').classList.add('hidden');

            document.getElementById('login-pin-input').value = '';
            document.getElementById('pin-login-error').classList.add('hidden');
            setTimeout(() => document.getElementById('login-pin-input').focus(), 100);
        };

        window.closePinModal = function() {
            const pinModal = document.getElementById('pin-modal');
            pinModal.classList.add('hidden');
            pinModal.classList.remove('flex');
        };

        window.verifyPinLogin = function() {
            const entered = document.getElementById('login-pin-input').value.replace(/\D/g, '');
            const errEl = document.getElementById('pin-login-error');
            const validPin = shopConfig.ownerPin ? String(shopConfig.ownerPin) : '1234';

            if (entered === validPin) {
                errEl.classList.add('hidden');
                isOwnerAuthenticated = true;
                closePinModal();
                showOwnerDashboard();
            } else {
                errEl.textContent = 'PIN incorreto. Tente novamente (padrão: 1234).';
                errEl.classList.remove('hidden');
                document.getElementById('login-pin-input').value = '';
                document.getElementById('login-pin-input').focus();
            }
        };

        window.toggleForgotPinView = function(showForgot) {
            document.getElementById('pin-login-view').classList.toggle('hidden', showForgot);
            document.getElementById('pin-forgot-view').classList.toggle('hidden', !showForgot);
            document.getElementById('pin-recover-error').classList.add('hidden');
        };

        window.resetPinWithPhone = async function() {
            const last4 = document.getElementById('recover-phone-digits').value.replace(/\D/g, '');
            const newPin = document.getElementById('recover-new-pin').value.replace(/\D/g, '');
            const errEl = document.getElementById('pin-recover-error');

            const officialDigits = normalizePhone(shopConfig.whatsapp);
            const expectedLast4 = officialDigits.slice(-4);

            if (last4.length !== 4 || last4 !== expectedLast4) {
                errEl.textContent = 'Os 4 últimos dígitos não conferem com o WhatsApp cadastrado da barbearia.';
                errEl.classList.remove('hidden');
                return;
            }
            if (newPin.length < 4 || newPin.length > 6) {
                errEl.textContent = 'O novo PIN deve ter entre 4 e 6 números.';
                errEl.classList.remove('hidden');
                return;
            }

            shopConfig.ownerPin = newPin;
            if (!useLocalFallback && currentUser && db) {
                const configDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'config_barbearia', 'geral');
                await setDoc(configDocRef, { ownerPin: newPin }, { merge: true });
            } else {
                saveLocalFallbackData();
            }

            isOwnerAuthenticated = true;
            closePinModal();
            showOwnerDashboard();
            showToast('Novo PIN salvo com sucesso!', 'success');
        };

        // ==========================================
        // PAINEL DO DONO (AGENDA + CONFIGURAÇÃO)
        // ==========================================
        function showOwnerDashboard() {
            const modal = document.getElementById('owner-panel-modal');
            modal.classList.remove('hidden');
            modal.classList.add('flex');

            // Preenche data de hoje por padrão
            const filterDateInput = document.getElementById('admin-filter-date');
            if (!filterDateInput.dataset.initialized) {
                filterDateInput.value = getTodayISO();
                filterDateInput.dataset.initialized = 'true';
            }

            // Preenche campos da Aba 2 com a configuração atual
            document.getElementById('cfg-name').value = shopConfig.name || '';
            document.getElementById('cfg-whatsapp').value = normalizePhone(shopConfig.whatsapp);
            document.getElementById('cfg-address').value = shopConfig.address || '';
            document.getElementById('cfg-hours').value = shopConfig.hours || '';
            document.getElementById('cfg-instagram').value = shopConfig.instagram || '@barbeariaimperial';
            document.getElementById('cfg-barbers').value = (shopConfig.barbers || []).join(', ');
            document.getElementById('cfg-new-pin').value = '';

            populateManualBookingControls();
            renderAdminServicesList();
            renderAdminPanel();
        }

        window.closeOwnerPanel = function() {
            const modal = document.getElementById('owner-panel-modal');
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        };

        window.copyBookingLink = function() {
            const shareUrl = window.location.href.split('#')[0];
            const tempInput = document.createElement('input');
            tempInput.value = shareUrl;
            document.body.appendChild(tempInput);
            tempInput.select();
            document.execCommand('copy');
            document.body.removeChild(tempInput);
            showToast('Link de agendamento copiado! Cole no seu Instagram ou WhatsApp.', 'success');
        };

        window.switchOwnerTab = function(tabName) {
            const tabs = ['agenda', 'config', 'services'];
            tabs.forEach(t => {
                const view = document.getElementById(`owner-tab-${t}`);
                const btn = document.getElementById(`owner-tab-btn-${t}`);
                const isActive = t === tabName;
                if (view) view.classList.toggle('hidden', !isActive);
                if (btn) {
                    btn.classList.toggle('border-imperial-gold', isActive);
                    btn.classList.toggle('bg-imperial-charcoal', isActive);
                    btn.classList.toggle('text-imperial-gold', isActive);
                    btn.classList.toggle('font-bold', isActive);
                    btn.classList.toggle('border-transparent', !isActive);
                    btn.classList.toggle('text-imperial-muted', !isActive);
                }
            });

            if (tabName === 'agenda') renderAdminPanel();
            if (tabName === 'services') renderAdminServicesList();
        };

        // ==========================================
        // AGENDAMENTO MANUAL PELO DONO
        // ==========================================
        window.toggleManualBookingForm = function() {
            const form = document.getElementById('manual-booking-form');
            form.classList.toggle('hidden');
            if (!form.classList.contains('hidden')) {
                populateManualBookingControls();
            }
        };

        function populateManualBookingControls() {
            const srvSelect = document.getElementById('man-service');
            const timeSelect = document.getElementById('man-time');
            const barberSelect = document.getElementById('man-barber');
            const dateInput = document.getElementById('man-date');

            if (srvSelect) {
                srvSelect.innerHTML = servicesData.map(s => `<option value="${s.id}">${s.name} (${formatCurrency(s.price)})</option>`).join('');
            }
            if (timeSelect) {
                timeSelect.innerHTML = availableTimes.map(t => `<option value="${t}">${t}</option>`).join('');
            }
            if (barberSelect) {
                barberSelect.innerHTML = ['Sem Preferência', ...shopConfig.barbers].map(b => `<option value="${b}">${b}</option>`).join('');
            }
            if (dateInput && !dateInput.value) {
                dateInput.value = getTodayISO();
            }
        }

        window.saveManualBooking = async function() {
            const clientName = document.getElementById('man-client').value.trim();
            const clientPhone = document.getElementById('man-phone').value.trim() || '(00) 00000-0000';
            const serviceId = document.getElementById('man-service').value;
            const date = document.getElementById('man-date').value;
            const time = document.getElementById('man-time').value;
            const barber = document.getElementById('man-barber').value;

            if (!clientName || !date || !time) {
                showToast('Preencha o nome do cliente, data e horário.', 'error');
                return;
            }

            const srv = servicesData.find(s => s.id === serviceId) || servicesData[0];
            const payload = {
                serviceId: srv.id,
                serviceName: srv.name,
                price: srv.price,
                duration: srv.duration,
                barber,
                date,
                time,
                clientName,
                clientPhone,
                clientPhoneNormalized: normalizePhone(clientPhone),
                status: 'agendado'
            };

            try {
                if (!useLocalFallback && currentUser && db) {
                    const bookingsRef = collection(db, 'artifacts', appId, 'public', 'data', 'agendamentos');
                    await addDoc(bookingsRef, {
                        ...payload,
                        createdAt: serverTimestamp(),
                        createdBy: currentUser.uid
                    });
                } else {
                    allBookings.push({ id: `manual_${Date.now()}`, ...payload });
                    saveLocalFallbackData();
                    renderTimeSlots();
                    renderAdminPanel();
                }

                document.getElementById('man-client').value = '';
                document.getElementById('man-phone').value = '';
                document.getElementById('manual-booking-form').classList.add('hidden');
                showToast('Agendamento manual salvo e horário bloqueado!', 'success');
            } catch (e) {
                showToast('Erro ao salvar agendamento manual.', 'error');
            }
        };

        window.setAdminDateToday = function() {
            document.getElementById('admin-filter-date').value = getTodayISO();
            renderAdminPanel();
        };

        window.clearAdminDateFilter = function() {
            document.getElementById('admin-filter-date').value = '';
            renderAdminPanel();
        };

        window.renderAdminPanel = function() {
            const filterDate = document.getElementById('admin-filter-date').value;
            const filterBarber = document.getElementById('admin-filter-barber').value;
            const filterStatus = document.getElementById('admin-filter-status').value;

            const baseMatches = allBookings.filter(b => {
                const matchDate = !filterDate || b.date === filterDate;
                const matchBarber = !filterBarber || filterBarber === 'todos' || b.barber === filterBarber;
                return matchDate && matchBarber;
            });

            const activeOrCompleted = baseMatches.filter(b => b.status !== 'cancelado');
            const completedOnly = baseMatches.filter(b => b.status === 'concluido');
            const totalRevenue = activeOrCompleted.reduce((acc, item) => acc + Number(item.price || 0), 0);

            document.getElementById('admin-stat-count').textContent = activeOrCompleted.length;
            document.getElementById('admin-stat-completed').textContent = completedOnly.length;
            document.getElementById('admin-stat-revenue').textContent = formatCurrency(totalRevenue);

            const displayList = baseMatches.filter(b => {
                if (filterStatus === 'ativos') return b.status === 'agendado' || b.status === 'concluido';
                return b.status === filterStatus;
            });

            const container = document.getElementById('admin-bookings-list');

            if (displayList.length === 0) {
                container.innerHTML = `
                    <div class="text-center py-10 px-4 rounded-2xl bg-imperial-black/50 border border-imperial-gold/15 text-imperial-muted text-sm">
                        <i class="fa-regular fa-calendar-check text-3xl text-imperial-gold/50 mb-2 block"></i>
                        Nenhum agendamento encontrado para este filtro.
                    </div>
                `;
                return;
            }

            container.innerHTML = displayList.map(item => {
                const isCancelled = item.status === 'cancelado';
                const isCompleted = item.status === 'concluido';

                let statusBadge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/15 text-amber-300 border border-amber-500/30">Agendado</span>`;
                if (isCompleted) {
                    statusBadge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">Concluído</span>`;
                } else if (isCancelled) {
                    statusBadge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-red-500/15 text-red-400 border border-red-500/30">Cancelado</span>`;
                }

                // Link direto do dono para o WhatsApp do cliente
                const clientWaNumber = formatWhatsAppLinkNumber(item.clientPhone);
                const msgToClient = `Olá, *${item.clientName}*! Aqui é da *${shopConfig.name}*. Passando para confirmar seu horário de *${item.serviceName}* no dia *${formatDateBR(item.date)} às ${item.time}*. Tudo certo?`;
                const waClientUrl = `https://wa.me/${clientWaNumber}?text=${encodeURIComponent(msgToClient)}`;

                return `
                    <div class="p-4 sm:p-5 rounded-2xl bg-imperial-black/80 border border-imperial-gold/25 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div class="space-y-1.5">
                            <div class="flex items-center gap-2.5 flex-wrap">
                                <span class="px-3 py-1 rounded-lg bg-imperial-gold text-imperial-black font-display font-bold text-xs">
                                    ${formatDateBR(item.date)} • ${item.time}
                                </span>
                                <span class="font-serif text-lg font-bold text-imperial-offwhite">${item.clientName}</span>
                                ${statusBadge}
                            </div>
                            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-imperial-muted">
                                <span><i class="fa-solid fa-scissors text-imperial-gold mr-1"></i>${item.serviceName}</span>
                                <span><i class="fa-solid fa-user-tie text-imperial-gold mr-1"></i>${item.barber}</span>
                                <span class="font-bold text-emerald-400">${formatCurrency(item.price)}</span>
                            </div>
                        </div>

                        <!-- Botões Grandes e Fáceis de Tocar no Celular -->
                        <div class="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
                            <a href="${waClientUrl}" target="_blank" rel="noopener noreferrer" class="px-4 py-3 sm:py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow">
                                <i class="fa-brands fa-whatsapp text-sm"></i>
                                <span>Chamar no WhatsApp</span>
                            </a>

                            ${(!isCompleted && !isCancelled) ? `
                                <button onclick="updateBookingStatus('${item.id}', 'concluido', this)" class="px-4 py-3 sm:py-2.5 rounded-xl bg-imperial-gold hover:bg-imperial-goldLight text-imperial-black text-xs font-bold transition-all flex items-center justify-center gap-1.5">
                                    <i class="fa-solid fa-check"></i>
                                    <span>Concluir Corte</span>
                                </button>
                                <button onclick="updateBookingStatus('${item.id}', 'cancelado', this)" class="px-4 py-3 sm:py-2.5 rounded-xl bg-red-950/70 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/30 text-xs font-bold transition-all flex items-center justify-center gap-1.5">
                                    <i class="fa-solid fa-xmark"></i>
                                    <span>Cancelar</span>
                                </button>
                            ` : `
                                <button onclick="updateBookingStatus('${item.id}', 'agendado', this)" class="px-4 py-3 sm:py-2.5 rounded-xl bg-imperial-slate hover:bg-imperial-gold hover:text-imperial-black text-imperial-offwhite text-xs font-semibold transition-all">
                                    Reabrir Horário
                                </button>
                            `}
                        </div>
                    </div>
                `;
            }).join('');
        };

        window.updateBookingStatus = async function(bookingId, newStatus, btnEl) {
            const originalHtml = btnEl ? btnEl.innerHTML : '';
            if (btnEl) {
                btnEl.disabled = true;
                btnEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i>`;
            }

            try {
                if (!useLocalFallback && currentUser && db) {
                    const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'agendamentos', bookingId);
                    await updateDoc(docRef, {
                        status: newStatus,
                        updatedAt: serverTimestamp()
                    });
                } else {
                    const idx = allBookings.findIndex(b => b.id === bookingId);
                    if (idx !== -1) {
                        allBookings[idx].status = newStatus;
                        saveLocalFallbackData();
                        renderTimeSlots();
                        renderAdminPanel();
                    }
                }

                const msgs = {
                    concluido: 'Atendimento concluído!',
                    cancelado: 'Reserva cancelada e horário liberado.',
                    agendado: 'Horário reaberto.'
                };
                showToast(msgs[newStatus] || 'Atualizado!', newStatus === 'cancelado' ? 'info' : 'success');
            } catch (error) {
                console.error('Erro ao atualizar:', error);
                showToast('Não foi possível atualizar. Tente novamente.', 'error');
                if (btnEl) {
                    btnEl.disabled = false;
                    btnEl.innerHTML = originalHtml;
                }
            }
        };

        // Salvar Configurações da Barbearia (Aba 2)
        window.saveShopConfig = async function() {
            const name = document.getElementById('cfg-name').value.trim();
            const whatsapp = normalizePhone(document.getElementById('cfg-whatsapp').value);
            const address = document.getElementById('cfg-address').value.trim();
            const hours = document.getElementById('cfg-hours').value.trim();
            const instagram = document.getElementById('cfg-instagram').value.trim();
            const barbersRaw = document.getElementById('cfg-barbers').value;
            const newPin = document.getElementById('cfg-new-pin').value.replace(/\D/g, '');

            if (!name) {
                showToast('Informe o nome da barbearia.', 'error');
                return;
            }
            if (whatsapp.length < 10) {
                showToast('Informe um número de WhatsApp válido com DDD.', 'error');
                return;
            }

            const barbersList = barbersRaw
                .split(',')
                .map(b => b.trim())
                .filter(b => b.length > 0);

            if (barbersList.length === 0) {
                showToast('Informe pelo menos um nome de profissional.', 'error');
                return;
            }

            if (newPin && (newPin.length < 4 || newPin.length > 6)) {
                showToast('Se for alterar o PIN, use entre 4 e 6 números.', 'error');
                return;
            }

            const btn = document.getElementById('save-config-btn');
            btn.disabled = true;
            btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i><span>Salvando no Site...</span>`;

            try {
                shopConfig = {
                    ...shopConfig,
                    name,
                    whatsapp,
                    address: address || shopConfig.address,
                    hours: hours || shopConfig.hours,
                    instagram: instagram || shopConfig.instagram,
                    barbers: barbersList,
                    ownerPin: newPin ? newPin : shopConfig.ownerPin
                };

                if (!useLocalFallback && currentUser && db) {
                    const configDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'config_barbearia', 'geral');
                    await setDoc(configDocRef, {
                        ...shopConfig,
                        services: servicesData,
                        updatedAt: serverTimestamp()
                    }, { merge: true });
                } else {
                    saveLocalFallbackData();
                    applyShopConfigToUI();
                }

                document.getElementById('cfg-new-pin').value = '';
                showToast('Site atualizado com os dados da sua barbearia!', 'success');
            } catch (error) {
                console.error('Erro ao salvar configurações:', error);
                showToast('Erro ao salvar alterações. Tente novamente.', 'error');
            } finally {
                btn.disabled = false;
                btn.innerHTML = `<i class="fa-solid fa-floppy-disk"></i><span>Salvar Alterações no Site</span>`;
            }
        };

        // ==========================================
        // GERENCIAR SERVIÇOS E PREÇOS (ABA 3)
        // ==========================================
        function renderAdminServicesList() {
            const container = document.getElementById('admin-services-list');
            if (!container) return;

            container.innerHTML = servicesData.map((srv, idx) => `
                <div class="p-3.5 rounded-xl bg-imperial-black/70 border border-imperial-gold/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div class="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                        <div class="sm:col-span-6">
                            <input type="text" id="srv-edit-name-${idx}" value="${srv.name.replace(/"/g, '&quot;')}" class="w-full bg-imperial-slate text-imperial-offwhite border border-imperial-gold/20 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold focus:outline-none focus:border-imperial-gold">
                        </div>
                        <div class="sm:col-span-3">
                            <div class="relative">
                                <span class="absolute left-3 top-2 text-xs text-imperial-gold font-bold">R$</span>
                                <input type="number" step="0.01" id="srv-edit-price-${idx}" value="${Number(srv.price).toFixed(2)}" class="w-full bg-imperial-slate text-imperial-offwhite border border-imperial-gold/20 rounded-lg pl-8 pr-2.5 py-2 text-xs sm:text-sm font-bold focus:outline-none focus:border-imperial-gold">
                            </div>
                        </div>
                        <div class="sm:col-span-3">
                            <input type="text" id="srv-edit-dur-${idx}" value="${srv.duration}" class="w-full bg-imperial-slate text-imperial-offwhite border border-imperial-gold/20 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-imperial-gold">
                        </div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0 justify-end">
                        <button type="button" onclick="saveEditedService(${idx})" class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors">
                            Salvar
                        </button>
                        ${servicesData.length > 1 ? `
                            <button type="button" onclick="deleteService(${idx})" title="Remover serviço" class="px-3 py-2 rounded-lg bg-red-950/70 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/30 text-xs transition-colors">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        ` : ''}
                    </div>
                </div>
            `).join('');
        }

        async function persistServicesList() {
            refreshServicesUI();
            renderAdminServicesList();
            populateManualBookingControls();
            updateBookingSummary();

            if (!useLocalFallback && currentUser && db) {
                const configDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'config_barbearia', 'geral');
                await setDoc(configDocRef, { services: servicesData, updatedAt: serverTimestamp() }, { merge: true });
            } else {
                saveLocalFallbackData();
            }
        }

        window.addNewService = async function() {
            const name = document.getElementById('new-srv-name').value.trim();
            const category = document.getElementById('new-srv-cat').value;
            const price = parseFloat(document.getElementById('new-srv-price').value);
            const duration = document.getElementById('new-srv-duration').value.trim() || '40 min';

            if (!name || isNaN(price) || price <= 0) {
                showToast('Preencha o nome e um preço válido para o serviço.', 'error');
                return;
            }

            servicesData.push({
                id: `srv-${Date.now()}`,
                category,
                name,
                duration,
                price,
                description: 'Atendimento personalizado com acabamento profissional.'
            });

            document.getElementById('new-srv-name').value = '';
            document.getElementById('new-srv-price').value = '';

            await persistServicesList();
            showToast('Novo serviço adicionado ao menu do site!', 'success');
        };

        window.saveEditedService = async function(idx) {
            const name = document.getElementById(`srv-edit-name-${idx}`).value.trim();
            const price = parseFloat(document.getElementById(`srv-edit-price-${idx}`).value);
            const duration = document.getElementById(`srv-edit-dur-${idx}`).value.trim();

            if (!name || isNaN(price) || price <= 0) {
                showToast('Nome ou preço inválido.', 'error');
                return;
            }

            servicesData[idx] = {
                ...servicesData[idx],
                name,
                price,
                duration: duration || servicesData[idx].duration
            };

            await persistServicesList();
            showToast('Preço e serviço atualizados no site!', 'success');
        };

        window.deleteService = async function(idx) {
            if (servicesData.length <= 1) return;
            servicesData.splice(idx, 1);
            await persistServicesList();
            showToast('Serviço removido do menu.', 'info');
        };

        // ==========================================
        // MENU MOBILE & INICIALIZAÇÃO
        // ==========================================
        const mobileBtn = document.getElementById('mobile-menu-btn');
        const mobileMenu = document.getElementById('mobile-menu');
        const mobileIcon = document.getElementById('mobile-menu-icon');

        mobileBtn.addEventListener('click', () => {
            mobileMenu.classList.toggle('hidden');
            if (mobileMenu.classList.contains('hidden')) {
                mobileIcon.classList.remove('fa-xmark');
                mobileIcon.classList.add('fa-bars');
            } else {
                mobileIcon.classList.remove('fa-bars');
                mobileIcon.classList.add('fa-xmark');
            }
        });

        document.querySelectorAll('.mobile-link').forEach(link => {
            link.addEventListener('click', () => {
                mobileMenu.classList.add('hidden');
                mobileIcon.classList.remove('fa-xmark');
                mobileIcon.classList.add('fa-bars');
            });
        });

        window.addEventListener('DOMContentLoaded', () => {
            filterServices('cabelo');
            applyShopConfigToUI();
            initBookingForm();
            initDatabase();
        });