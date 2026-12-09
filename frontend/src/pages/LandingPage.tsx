import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import PublicLayout from '@/components/layout/PublicLayout';
import HeroSection from '@/components/landing/HeroSection';
import AboutSection from '@/components/landing/AboutSection';
import NewsSection from '@/components/landing/NewsSection';

const LandingPage = () => {
    const { hash, key } = useLocation();

    // «Sobre nosotros» y «Noticias», en la barra de arriba, llevan a /#about y /#news. React Router cambia la
    // dirección sin recargar la página, y así el navegador no baja solo hasta la sección: lo hace este efecto. key
    // cambia con cada clic, así que también baja si se vuelve a pulsar el mismo enlace.
    useEffect(() => {
        if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
    }, [hash, key]);

    return (
        <PublicLayout>
            <HeroSection />
            <AboutSection />
            <NewsSection />
        </PublicLayout>
    );
};

export default LandingPage;
