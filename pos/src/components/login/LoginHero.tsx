import heroImage from "../../assets/login-hero.jpg";

type Props = {
  brand?: string;
};

export function LoginHero({ brand }: Props) {
  return (
    <aside className="login-hero" aria-hidden="true">
      <img
        src={heroImage}
        alt={brand ? `${brand} hero` : "Login illustration"}
        className="login-hero-image"
      />
    </aside>
  );
}
