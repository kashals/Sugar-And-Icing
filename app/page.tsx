import HomeBackground from './_components/HomeBackground';
import HomeHero from './_components/HomeHero';
import HomeSocials from './_components/HomeSocials';

export default function Home() {
    return (
        <div className="min-h-screen overflow-hidden relative">
            <HomeBackground />
            <HomeHero />
            <HomeSocials />
        </div>
    );
}
