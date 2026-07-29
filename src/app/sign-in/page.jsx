import SignInLayer from "@/components/SignInLayer";

export const metadata = {
  title: { absolute: "Admin" },
  description: "Sign in to the admin panel.",
};

const Page = () => {
  return (
    <>
      {/* SignInLayer */}
      <SignInLayer />
    </>
  );
};

export default Page;
