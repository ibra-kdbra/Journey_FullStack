import { Injectable } from '@nestjs/common';

//Minimal shapes of the client libraries these teaching stubs stand in for
export interface S3GetObjectParams {
  Bucket: string;
  Key?: string;
}

export interface S3Client {
  getObject(
    params: S3GetObjectParams,
    callback: (err: Error | null, data?: { Body?: unknown }) => void,
  ): void;
}

export interface CloudStorageClient {
  bucket(name: string): {
    file(filename: string): { download(): Promise<[Buffer]> };
  };
}

const s3 = {} as S3Client;
const cloudStorage = {} as CloudStorageClient;

@Injectable()
//Bad ❌
export class StorageService {
  public findAmazonS3File(filename: string) {
    //Custom S3 Implementation here
    // Set up S3 getObject parameters
    const params = {
      Bucket: 'STORAGE',
      Key: process.env.AWS_key,
    };

    // Fetch the file from S3
    s3.getObject(params, (err, data) => {
      if (err) {
        console.error(err);
        throw new Error('Error fetching the file from S3');
      } else {
        return data?.Body; // Return the file data in the response
      }
    });
  }

  public async findGoogleCloudStorageFile(filename: string) {
    //Google Cloud Storage specific implementation
    //To adhere to DIP
    // Get the file reference
    const bucket = cloudStorage.bucket('STORAGE');
    const file = bucket.file(filename);

    // Download the file
    const [fileContent] = await file.download();

    return fileContent;
  }
}

//-------------------------------------------------------------------------------------

//Good ✅
//Use an abstract class to provide a common structure for different implementations
//You have to implement each Storage Service using this
export abstract class StorageFetcher {
  abstract findFile(filename: string): unknown;
}
