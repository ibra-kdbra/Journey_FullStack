import {
	Html,
	Loader,
	OrbitControls,
	Preload,
	useAnimations,
	useGLTF,
} from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useState } from "react";

const Avatar = () => {
	const [index, setIndex] = useState(1);
	const avatar = useGLTF("/myavatar.glb");
	const { actions, names } = useAnimations(avatar.animations, avatar.scene);
	const [isClicked, setIsClicked] = useState(false);
	useEffect(() => {
		actions[names[index]]?.reset().fadeIn(0.5).play();

		return () => {
			actions[names[index]]?.fadeOut(0.5);
		};
	}, [index, actions, names]);

	return (
		<group>
			<primitive
				object={avatar.scene}
				scale={2}
				position-y={-2}
				rotation-y={-0.5}
				position-x={[-1]}
			/>

			<Html position={[-3.7, 0.3, 0]}>
				<button
					className="bg-theme text-black w-[100px] p-2  rounded-lg text-xs sm:text-lg sm:w-[200px] hover:bg-white hover:scale-110 duration-500"
					onClick={() => {
						setIndex((index + 1) % names.length);
						setIsClicked(!isClicked);
					}}
				>
					{isClicked ? "Check out my moves" : "Impress Me!"}
				</button>
			</Html>
		</group>
	);
};

export const AvatarCanvas = () => {
	return (
		<>
			<Canvas dpr={[1, 2]}>
				{/* three r155+ uses physically based light units: scale by PI to match the pre-r155 look */}
				<ambientLight intensity={0.5 * Math.PI} />
				<pointLight position={[1, 1, 1]} intensity={Math.PI} decay={0} />
				<OrbitControls enabled={false} />
				<Suspense fallback={null}>
					<Avatar />
				</Suspense>
				<Preload all />
			</Canvas>
			{/* drei's Loader is plain DOM and belongs outside the Canvas; rendering it
			    through <Html> inside the Suspense fallback throws on unmount with R3F 9. */}
			<Loader />
		</>
	);
};
