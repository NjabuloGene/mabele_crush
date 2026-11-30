import { ImageSourcePropType } from 'react-native';

type OptionalAssetContext = {
  keys: () => string[];
  (key: string): ImageSourcePropType;
};

const uiAssets = (
  require as typeof require & {
    context: (
      path: string,
      recursive?: boolean,
      filter?: RegExp
    ) => OptionalAssetContext;
  }
).context(
  '../../assets/ui',
  false,
  /^\.\/(savannah_bg|woven_mat)\.(png|jpe?g)$/
);

const loadOptionalUiAsset = (name: string): ImageSourcePropType | null => {
  const keys = uiAssets.keys();
  for (const extension of ['png', 'jpg', 'jpeg']) {
    const key = `./${name}.${extension}`;
    if (keys.includes(key)) return uiAssets(key);
  }
  return null;
};

export const SAVANNAH_BACKGROUND = loadOptionalUiAsset('savannah_bg');
export const WOVEN_MAT_BACKGROUND = loadOptionalUiAsset('woven_mat');
