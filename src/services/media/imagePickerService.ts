import * as ImagePicker from 'expo-image-picker';

export type SelectedImageSource = 'library' | 'camera';

export type SelectedImage = {
  uri: string;
  width?: number;
  height?: number;
  fileName?: string;
  source: SelectedImageSource;
  base64?: string;
  mimeType?: string;
};

export type ImagePermissionResult = {
  granted: boolean;
  status: string;
  canAskAgain: boolean;
  error?: string;
};

export type ImagePickerResult = {
  image: SelectedImage | null;
  error?: string;
  cancelled?: boolean;
};

function messageFromError(error: unknown) {
  return error instanceof Error ? error.message : 'Image selection is not available right now.';
}

function normalizePermissionResult(
  permission: ImagePicker.CameraPermissionResponse | ImagePicker.MediaLibraryPermissionResponse,
): ImagePermissionResult {
  return {
    granted: permission.granted,
    status: permission.status,
    canAskAgain: permission.canAskAgain,
  };
}

function normalizeAsset(
  asset: ImagePicker.ImagePickerAsset,
  source: SelectedImageSource,
): SelectedImage {
  return {
    uri: asset.uri,
    width: asset.width || undefined,
    height: asset.height || undefined,
    fileName: asset.fileName ?? undefined,
    source,
    base64: asset.base64 ?? undefined,
    mimeType: asset.mimeType ?? undefined,
  };
}

export async function requestMediaLibraryPermission(): Promise<ImagePermissionResult> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    return normalizePermissionResult(permission);
  } catch (error) {
    return {
      granted: false,
      status: 'error',
      canAskAgain: false,
      error: messageFromError(error),
    };
  }
}

export async function requestCameraPermission(): Promise<ImagePermissionResult> {
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();

    return normalizePermissionResult(permission);
  } catch (error) {
    return {
      granted: false,
      status: 'error',
      canAskAgain: false,
      error: messageFromError(error),
    };
  }
}

export async function pickImageFromLibrary(): Promise<ImagePickerResult> {
  const permission = await requestMediaLibraryPermission();

  if (!permission.granted) {
    return {
      image: null,
      error:
        permission.error ??
        'Photo library permission was not granted. You can still paste Japanese text manually.',
    };
  }

  try {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: false,
      quality: 0.85,
      base64: true,
    });

    if (result.canceled) {
      return {
        image: null,
        cancelled: true,
      };
    }

    return {
      image: result.assets[0] ? normalizeAsset(result.assets[0], 'library') : null,
    };
  } catch (error) {
    return {
      image: null,
      error: messageFromError(error),
    };
  }
}

export async function takePhotoWithCamera(): Promise<ImagePickerResult> {
  const permission = await requestCameraPermission();

  if (!permission.granted) {
    return {
      image: null,
      error:
        permission.error ??
        'Camera permission was not granted. You can still paste Japanese text manually.',
    };
  }

  try {
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      base64: true,
    });

    if (result.canceled) {
      return {
        image: null,
        cancelled: true,
      };
    }

    return {
      image: result.assets[0] ? normalizeAsset(result.assets[0], 'camera') : null,
    };
  } catch (error) {
    return {
      image: null,
      error: messageFromError(error),
    };
  }
}

export function clearSelectedImage(): null {
  return null;
}
