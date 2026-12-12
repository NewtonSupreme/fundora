// One icon family for the whole app: Phosphor (MIT). Chrome icons use the
// "regular" weight; feature tiles, categories and levels use "duotone", whose
// fill the `.duo` class paints in the brand's soft mint (see styles.css), so
// every illustrated icon has the same black stroke + mint fill.
import {
  Camera as PCamera,
  ImageSquare as PImageSquare,
  Smiley,
  Armchair,
  ContactlessPayment,
  EyeSlash,
  IdentificationCard,
  ArrowCounterClockwise,
  ArrowLeft as PArrowLeft,
  ArrowRight as PArrowRight,
  ArrowSquareOut,
  ArrowsLeftRight,
  Fire,
  GlobeHemisphereWest,
  ShareNetwork,
  Cube,
  Bag,
  Basket,
  Bell as PBell,
  Bicycle,
  Buildings,
  Calculator as PCalculator,
  Car,
  Certificate,
  ClockCountdown,
  FlowerLotus,
  Handshake,
  Heartbeat,
  HouseLine,
  Lifebuoy,
  Motorcycle,
  Scales,
  ShieldPlus,
  Truck,
  Umbrella,
  CalendarBlank,
  CalendarCheck,
  CaretDown,
  CaretLeft,
  CaretRight,
  Cardholder,
  ChartLineUp,
  Check as PCheck,
  CheckCircle,
  CircleNotch,
  Clock,
  ClockCounterClockwise,
  Coins,
  Compass as PCompass,
  Copy as PCopy,
  Crown as PCrown,
  CurrencyCircleDollar,
  DeviceMobile,
  Diamond,
  Drop,
  FastForward as PFastForward,
  FileText as PFileText,
  FirstAidKit,
  Flask,
  Gear,
  Gift,
  GithubLogo,
  GraduationCap,
  HandCoins,
  Heart as PHeart,
  Hourglass,
  House,
  type Icon as PhosphorIcon,
  type IconWeight,
  Info as PInfo,
  Laptop,
  Lightning,
  Link,
  List,
  LockSimple,
  LockSimpleOpen,
  MagnifyingGlass,
  MapPin,
  Medal,
  Package,
  Percent,
  PiggyBank as PPiggyBank,
  Plant,
  Pulse,
  QrCode as PQrCode,
  Question,
  Receipt,
  Scan,
  SealCheck,
  SealPercent,
  ShieldCheck as PShieldCheck,
  ShoppingBagOpen,
  SignOut,
  Signature,
  SoccerBall,
  Sparkle,
  Star,
  Storefront,
  Television,
  Ticket,
  TrendDown,
  TrendUp,
  Trophy,
  TShirt,
  UserCircle,
  Users,
  Wallet as PWallet,
  Warning,
  X as PX,
  XCircle as PXCircle,
} from "@phosphor-icons/react";
import type { CSSProperties } from "react";

export type IconProps = {
  size?: number;
  /** Kept for call sites written for stroke icons: 2+ maps to "bold". */
  strokeWidth?: number;
  weight?: IconWeight;
  /** Duotone with the brand's mint fill. */
  duo?: boolean;
  className?: string;
  style?: CSSProperties;
  "aria-hidden"?: boolean;
};

export type AppIcon = (props: IconProps) => JSX.Element;

function wrap(P: PhosphorIcon): AppIcon {
  const C = ({ size = 20, strokeWidth, weight, duo, className = "", style, ...rest }: IconProps) => (
    <P
      size={size}
      weight={duo ? "duotone" : (weight ?? (strokeWidth !== undefined && strokeWidth >= 2.1 ? "bold" : "regular"))}
      className={`${duo ? "duo " : ""}shrink-0 ${className}`}
      style={style}
      aria-hidden={rest["aria-hidden"] ?? true}
    />
  );
  return C;
}

// Names kept from the previous icon set, so call sites read the same.
export const Activity = wrap(Pulse);
export const AlertTriangle = wrap(Warning);
export const ArrowLeft = wrap(PArrowLeft);
export const ArrowRight = wrap(PArrowRight);
export const BadgeCheck = wrap(SealCheck);
export const BadgePercent = wrap(SealPercent);
export const Bell = wrap(PBell);
export const Building2 = wrap(Buildings);
export const Calculator = wrap(PCalculator);
export const CalendarCheck2 = wrap(CalendarCheck);
export const CalendarClock = wrap(CalendarBlank);
export const CalendarDays = wrap(CalendarBlank);
export const Check = wrap(PCheck);
export const CheckCircle2 = wrap(CheckCircle);
export const CircleCheck = wrap(CheckCircle);
export const ChevronDown = wrap(CaretDown);
export const ChevronLeft = wrap(CaretLeft);
export const ChevronRight = wrap(CaretRight);
export const Clock3 = wrap(Clock);
export const Compass = wrap(PCompass);
export const Copy = wrap(PCopy);
export const Crown = wrap(PCrown);
export const Droplets = wrap(Drop);
export const ExternalLink = wrap(ArrowSquareOut);
export const FastForward = wrap(PFastForward);
export const FileSignature = wrap(Signature);
export const FileText = wrap(PFileText);
export const FlaskConical = wrap(Flask);
export const Github = wrap(GithubLogo);
export const Heart = wrap(PHeart);
export const HelpCircle = wrap(Question);
export const History = wrap(ClockCounterClockwise);
export const Home = wrap(House);
export const Info = wrap(PInfo);
export const Link2 = wrap(Link);
export const Loader2 = wrap(CircleNotch);
export const Lock = wrap(LockSimple);
export const LogOut = wrap(SignOut);
export const Menu = wrap(List);
export const PiggyBank = wrap(PPiggyBank);
export const QrCode = wrap(PQrCode);
export const RotateCcw = wrap(ArrowCounterClockwise);
export const Search = wrap(MagnifyingGlass);
export const Settings = wrap(Gear);
export const ShieldCheck = wrap(PShieldCheck);
export const ShoppingBag = wrap(ShoppingBagOpen);
export const Sparkles = wrap(Sparkle);
export const Store = wrap(Storefront);
export const TrendingDown = wrap(TrendDown);
export const TrendingUp = wrap(TrendUp);
export const Unlock = wrap(LockSimpleOpen);
export const Wallet = wrap(PWallet);
export const WalletCards = wrap(Cardholder);
export const X = wrap(PX);
export const XCircle = wrap(PXCircle);
export const Zap = wrap(Lightning);

// Illustrated (duotone) icons for tiles, categories and levels.
export const IconBag = wrap(Bag);
export const IconBasket = wrap(Basket);
export const IconBike = wrap(Bicycle);
export const IconCalendar = wrap(CalendarCheck);
export const IconChart = wrap(ChartLineUp);
export const IconCoins = wrap(Coins);
export const IconDiamond = wrap(Diamond);
export const IconDollar = wrap(CurrencyCircleDollar);
export const IconGift = wrap(Gift);
export const IconGrad = wrap(GraduationCap);
export const IconHandCoins = wrap(HandCoins);
export const IconHealth = wrap(FirstAidKit);
export const IconHome = wrap(Armchair);
export const IconHourglass = wrap(Hourglass);
export const IconLaptop = wrap(Laptop);
export const IconMapPin = wrap(MapPin);
export const IconMedal = wrap(Medal);
export const IconPackage = wrap(Package);
export const IconPercent = wrap(Percent);
export const IconPhone = wrap(DeviceMobile);
export const IconPlant = wrap(Plant);
export const IconReceipt = wrap(Receipt);
export const IconScan = wrap(Scan);
export const IconShirt = wrap(TShirt);
export const IconSoccer = wrap(SoccerBall);
export const IconStar = wrap(Star);
export const IconStore = wrap(Storefront);
export const IconTicket = wrap(Ticket);
export const IconTrophy = wrap(Trophy);
export const IconTv = wrap(Television);
export const IconUser = wrap(UserCircle);
export const IconUsers = wrap(Users);
export const IconCrown = wrap(PCrown);
// Insurance and financing.
export const IconCar = wrap(Car);
export const IconMoto = wrap(Motorcycle);
export const IconTruck = wrap(Truck);
export const IconHeartbeat = wrap(Heartbeat);
export const IconUmbrella = wrap(Umbrella);
export const IconLotus = wrap(FlowerLotus);
export const IconHouse = wrap(HouseLine);
export const IconLifebuoy = wrap(Lifebuoy);
export const IconShield = wrap(ShieldPlus);
export const IconScales = wrap(Scales);
export const IconHandshake = wrap(Handshake);
export const IconCountdown = wrap(ClockCountdown);
export const IconCertificate = wrap(Certificate);
export const IconExchange = wrap(ArrowsLeftRight);
export const IconCube = wrap(Cube);
export const IconFire = wrap(Fire);
export const IconGlobe = wrap(GlobeHemisphereWest);
export const IconShare = wrap(ShareNetwork);
// Identity verification.
export const IconChip = wrap(ContactlessPayment);
export const IconHidden = wrap(EyeSlash);
export const IconIdCard = wrap(IdentificationCard);
export const Camera = wrap(PCamera);
export const ImageSquare = wrap(PImageSquare);
export const IconFace = wrap(Smiley);
