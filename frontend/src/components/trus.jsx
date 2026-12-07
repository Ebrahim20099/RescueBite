import LogoLoop from '../components/trusted.jsx';

const restaurantLogos = [
  { 
    id: "koshary-tahrir", 
    title: "كشري التحرير", 
    src: "https://tapcom-live.ams3.cdn.digitaloceanspaces.com/media/cache/b8/38/b838905e44e7a80b99a99cc1ca72102d.jpg", 
    href: "#",
    hoverColor: "#e11d48" 
  },
  { 
    id: "abo-shakra", 
    title: "مشويات أبو شقرة", 
    src: "https://scontent.fcai19-2.fna.fbcdn.net/v/t39.30808-1/502979199_1098332595674601_5393834680176462307_n.jpg?stp=dst-jpg_tt6&cstp=mx1652x1652&ctp=s200x200&_nc_cat=108&_nc_map=urlgen_bucketless&ccb=1-7&_nc_sid=2d3e12&_nc_ohc=x6E2NAGYxJIQ7kNvwHR0aT6&_nc_oc=AdoCVMZlezj4m85ZxNjS3qlgBQB73q_pqZDAfRkyDDr0r6Mq1gUNGFU7SkpCU_aASgU&_nc_zt=24&_nc_ht=scontent.fcai19-2.fna&_nc_gid=pZUob6m5er9iTMC3uwNrzA&_nc_ss=7b389&oh=00_AQUrsWhjxK9lKrgktsPmBwJ4AA2-FDb7hAjBn1lRrw7EDg&oe=6B18ABE1", 
    href: "#",
    hoverColor: "#f59e0b" 
  },
  { 
    id: "pronto-pizza", 
    title: "برونتو بيتزا", 
    src: "https://scontent.fcai19-2.fna.fbcdn.net/v/t39.30808-1/327352447_893589838735756_484373418866321361_n.jpg?stp=dst-jpg_tt6&cstp=mx588x588&ctp=s200x200&_nc_cat=109&_nc_map=urlgen_bucketless&ccb=1-7&_nc_sid=2d3e12&_nc_ohc=yOC02Ulm_F0Q7kNvwFXNbuC&_nc_oc=AdoBLntiIMVujJhwdIQUG6oEA3jN_9XFL5kXjDZsTn1NEc-sY6rn_niP9sq3reZbWmQ&_nc_zt=24&_nc_ht=scontent.fcai19-2.fna&_nc_gid=58AkPxM-V59wW6Cx3hDpyQ&_nc_ss=7b389&oh=00_AQXSazz2HKNnpzh2347EC5QAzf1N0wbkB7CW7qNQDjP8yg&oe=6B18A8A1", 
    href: "#",
    hoverColor: "#10b981" 
  },
  { 
    id: "zooba", 
    title: "حضرموت عنتر", 
    src: "https://hadramout-antar.com/images/logo.png", 
    href: "#",
    hoverColor: "#8b5cf6" 
    
  },
];

export default function TrustedPartners() {
  return (
    <div className="py-8 w-full max-w-5xl mx-auto">
      <LogoLoop
        logos={restaurantLogos}
        speed={70}
        direction="left"
        logoHeight={38}
        gap={56}
        scaleOnHover
      />
    </div>
  );
}