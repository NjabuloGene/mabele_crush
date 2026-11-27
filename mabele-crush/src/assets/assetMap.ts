import { ImageSourcePropType } from 'react-native';
import { ProduceType } from '../engine/types';

export { ALL_PRODUCE } from '../engine/types';

export interface ProduceSpriteSet {
  label: string;
  fallbackColor: string;
  whole: ImageSourcePropType | null;
  halfLeft: ImageSourcePropType | null;
  halfRight: ImageSourcePropType | null;
  juice: ImageSourcePropType | null;
}

export const ASSET_MAP: Record<ProduceType, ProduceSpriteSet> = {
  naartjie: {
    label: 'Naartjie',
    fallbackColor: '#FF7A00',
    whole: require('../../assets/produce/naartjie/whole.png'),
    halfLeft: require('../../assets/produce/naartjie/half_left.png'),
    halfRight: require('../../assets/produce/naartjie/half_right.png'),
    juice: require('../../assets/produce/naartjie/juice.png'),
  },
  marula: {
    label: 'Marula',
    fallbackColor: '#E6B800',
    whole: require('../../assets/produce/marula/whole.png'),
    halfLeft: require('../../assets/produce/marula/half_left.png'),
    halfRight: require('../../assets/produce/marula/half_right.png'),
    juice: require('../../assets/produce/marula/juice.png'),
  },
  prickly_pear: {
    label: 'Prickly Pear',
    fallbackColor: '#D81B60',
    whole: require('../../assets/produce/prickly_pear/whole.png'),
    halfLeft: require('../../assets/produce/prickly_pear/half_left.png'),
    halfRight: require('../../assets/produce/prickly_pear/half_right.png'),
    juice: require('../../assets/produce/prickly_pear/juice.png'),
  },
  avocado: {
    label: 'Avocado',
    fallbackColor: '#558B2F',
    whole: require('../../assets/produce/avocado/whole.png'),
    halfLeft: require('../../assets/produce/avocado/half_left.png'),
    halfRight: require('../../assets/produce/avocado/half_right.png'),
    juice: require('../../assets/produce/avocado/juice.png'),
  },
  imifino: {
    label: 'Imifino',
    fallbackColor: '#2E7D32',
    whole: require('../../assets/produce/imifino/whole.png'),
    halfLeft: require('../../assets/produce/imifino/half_left.png'),
    halfRight: require('../../assets/produce/imifino/half_right.png'),
    juice: require('../../assets/produce/imifino/juice.png'),
  },
  mabele: {
    label: 'Mabele',
    fallbackColor: '#8D3B24',
    whole: require('../../assets/produce/mabele/whole.png'),
    halfLeft: require('../../assets/produce/mabele/half_left.png'),
    halfRight: require('../../assets/produce/mabele/half_right.png'),
    juice: require('../../assets/produce/mabele/juice.png'),
  },
  mealie: {
    label: 'Mealie',
    fallbackColor: '#FBC02D',
    whole: require('../../assets/produce/mealie/whole.png'),
    halfLeft: require('../../assets/produce/mealie/half_left.png'),
    halfRight: require('../../assets/produce/mealie/half_right.png'),
    juice: require('../../assets/produce/mealie/juice.png'),
  },
};